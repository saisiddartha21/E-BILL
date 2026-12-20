import { NextResponse } from "next/server";
import prisma from "@/lib/db";
import { parseInvoiceText, extractTextFallback } from "@/lib/pdf-invoice";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const formData = await request.formData();
    const file = formData.get("file");

    if (!(file instanceof File) || !/\.pdf$/i.test(file.name) && file.type !== "application/pdf") {
      return NextResponse.json({ error: "Please upload a PDF invoice." }, { status: 400 });
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    let text = "";
    try {
      const pdf = require("pdf-parse/lib/pdf-parse.js");
      const result = await pdf(buffer);
      text = (result.text || "").replace(/\r/g, "");
    } catch {
      text = "";
    }
    // Fallback extraction for PDFs pdf-parse cannot handle.
    if (text.replace(/\s/g, "").length < 20) {
      const fallback = extractTextFallback(buffer);
      if (fallback.replace(/\s/g, "").length > text.replace(/\s/g, "").length) text = fallback;
    }

    if (text.replace(/\s/g, "").length < 20) {
      return NextResponse.json(
        {
          error:
            "This PDF has no readable text — it looks like a scanned image. Please upload the original text PDF from the supplier, or add the items manually below. (Scanned PDFs need OCR, which is not enabled yet.)",
          items: [],
        },
        { status: 422 }
      );
    }

    const products = await prisma.product.findMany({ where: { isActive: true } });
    const parsed = parseInvoiceText(text, products);

    return NextResponse.json({
      invoiceNumber: parsed.invoiceNumber,
      date: parsed.date,
      supplierName: parsed.supplierName,
      items: parsed.items,
      text,
      warning: parsed.items.length
        ? undefined
        : "PDF was read, but no product lines were recognised. Please check the items and add them manually below.",
    });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Could not read this PDF invoice." }, { status: 500 });
  }
}
