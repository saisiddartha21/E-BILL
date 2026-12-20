"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Search, Plus, Filter, Edit, Trash2, AlertTriangle, Package, Barcode, Printer } from "lucide-react";
import { printBarcodeLabels } from "@/lib/barcode";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { Table, TableHeader, TableRow, TableHead, TableBody, TableCell } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from "@/components/ui/select";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { formatCurrency } from "@/lib/utils";
import toast from "react-hot-toast";

export default function ProductsPage() {
  const [isAdmin, setIsAdmin] = useState(false);
  const router = useRouter();

  const [products, setProducts] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");

  useEffect(() => {
    fetch("/api/auth/me")
      .then(res => res.json())
      .then(data => setIsAdmin(data.user?.role === "ADMIN"))
      .catch(err => console.error(err));
  }, []);
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [category, setCategory] = useState("all");
  const [brand, setBrand] = useState("");
  const [lowStock, setLowStock] = useState(false);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  useEffect(() => {
    const handler = setTimeout(() => setDebouncedSearch(search), 500);
    return () => clearTimeout(handler);
  }, [search]);

  useEffect(() => {
    fetchCategories();
  }, []);

  // Filter changes go back to page 1 (else narrow search on page 3
  // shows empty list / "Page 3 of 1")
  useEffect(() => { setPage(1); }, [debouncedSearch, category, brand, lowStock]);

  useEffect(() => {
    fetchProducts();
  }, [debouncedSearch, category, brand, lowStock, page]);

  const fetchCategories = async () => {
    try {
      const res = await fetch("/api/categories");
      if (res.ok) setCategories(await res.json());
    } catch (err) {
      console.error(err);
    }
  };

  const fetchProducts = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        page: page.toString(),
        limit: "20",
        search: debouncedSearch,
        brand,
        sort: "createdAt",
      });
      if (category !== "all") params.append("categoryId", category);
      if (lowStock) params.append("lowStock", "true");

      const res = await fetch(`/api/products?${params.toString()}`, { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        setProducts(data.products || []);
        setTotalPages(data.totalPages || 1);
      }
    } catch (err) {
      toast.error("Failed to load products");
    } finally {
      setLoading(false);
    }
  };

  const [resetOpen, setResetOpen] = useState(false);
  const [resetConfirmText, setResetConfirmText] = useState("");
  const [resetting, setResetting] = useState(false);

  const handleResetAll = async () => {
    if (resetConfirmText !== "DELETE") return;
    setResetting(true);
    try {
      const res = await fetch("/api/products/reset-all", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ confirm: "DELETE" }),
      });
      const data = await res.json().catch(() => null);
      if (res.ok) {
        toast.success(`All products deleted (${data?.productsDeleted ?? 0}). Stock cleared.`);
        setResetOpen(false);
        setResetConfirmText("");
        setPage(1);
        setSearch("");
        fetchProducts();
      } else {
        toast.error(data?.error || "Failed to delete all products");
      }
    } catch {
      toast.error("Could not reach the server. Check your connection and try again.");
    } finally {
      setResetting(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Are you sure you want to delete this product?")) return;
    try {
      const res = await fetch(`/api/products/${id}`, { method: "DELETE" });
      if (res.ok) {
        toast.success("Product deleted successfully");
        fetchProducts();
      } else {
        const error = await res.json();
        toast.error(error.error || "Failed to delete");
      }
    } catch (err) {
      toast.error("An error occurred");
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <h1 className="text-2xl font-bold flex items-center gap-2">
          <Package className="w-6 h-6" /> Products
        </h1>
        {isAdmin && (
          <div className="flex flex-wrap gap-2">
            <AlertDialog
              open={resetOpen}
              onOpenChange={(open) => {
                setResetOpen(open);
                if (!open) setResetConfirmText("");
              }}
            >
              <AlertDialogTrigger asChild>
                <Button variant="outline" className="flex items-center gap-2 border-red-300 text-red-600 hover:bg-red-50 hover:text-red-700">
                  <Trash2 className="w-4 h-4" /> Reset All Products
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Delete all products?</AlertDialogTitle>
                  <AlertDialogDescription>
                    This permanently deletes every product and clears all stock
                    (including example products added from a PDF). Purchase and
                    return item lines for these products are also removed.
                    Sales invoices are kept. This cannot be undone.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <div>
                  <label htmlFor="resetConfirm" className="text-sm font-medium">
                    Type DELETE to confirm
                  </label>
                  <Input
                    id="resetConfirm"
                    value={resetConfirmText}
                    onChange={(e) => setResetConfirmText(e.target.value)}
                    placeholder="DELETE"
                    autoComplete="off"
                    className="mt-1.5"
                  />
                </div>
                <AlertDialogFooter>
                  <AlertDialogCancel disabled={resetting}>Cancel</AlertDialogCancel>
                  <AlertDialogAction
                    disabled={resetConfirmText !== "DELETE" || resetting}
                    onClick={(e) => {
                      e.preventDefault();
                      handleResetAll();
                    }}
                    className="bg-red-600 text-white hover:bg-red-700"
                  >
                    {resetting ? "Deleting..." : "Delete All Products"}
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
            <Button variant="outline" className="flex items-center gap-2" disabled={!products.length}
              onClick={() => { if (!printBarcodeLabels(products)) toast.error("Allow popups to print labels"); }}>
              <Printer className="w-4 h-4" /> Print Barcode Labels
            </Button>
            <Button asChild variant="outline"><Link href="/products/categories">Categories</Link></Button>
            <Button asChild className="flex items-center gap-2"><Link href="/products/new">
                <Plus className="w-4 h-4" /> Add Product
              </Link></Button>
          </div>
        )}
      </div>

      <Card className="p-4">
        <div className="flex flex-col md:flex-row gap-4 mb-6">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-3 h-4 w-4 text-gray-400" />
            <Input
              placeholder="Search by name, SKU, or barcode..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9"
            />
          </div>
          <Select value={category} onValueChange={setCategory}>
            <SelectTrigger className="w-[180px]">
              <SelectValue placeholder="All Categories" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Categories</SelectItem>
              {categories.map((c) => (
                <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Input
            placeholder="Filter by brand"
            value={brand}
            onChange={(e) => setBrand(e.target.value)}
            className="w-[180px]"
          />
          <Button
            variant={lowStock ? "destructive" : "outline"}
            onClick={() => setLowStock(!lowStock)}
            className="flex items-center gap-2"
          >
            <Filter className="w-4 h-4" /> Low Stock
          </Button>
        </div>

        {loading ? (
          <div className="space-y-3">
            {[1, 2, 3, 4, 5].map((i) => (
              <div key={i} className="h-12 bg-gray-100 animate-pulse rounded" />
            ))}
          </div>
        ) : products.length === 0 ? (
          <div className="text-center py-10 text-gray-500">
            <Package className="w-12 h-12 mx-auto mb-3 opacity-20" />
            <p>No products found.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>SKU</TableHead>
                  <TableHead>Name</TableHead>
                  <TableHead>Category</TableHead>
                  <TableHead>Brand</TableHead>
                  <TableHead>Price</TableHead>
                  <TableHead>Stock</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {products.map((p) => {
                  const isLow = p.currentStock <= p.minStockLevel;
                  return (
                    <TableRow key={p.id}>
                      <TableCell className="font-medium">{p.sku}</TableCell>
                      <TableCell>{p.name}</TableCell>
                      <TableCell>{p.category?.name || "N/A"}</TableCell>
                      <TableCell>{p.brand || "-"}</TableCell>
                      <TableCell>{formatCurrency(p.sellingPrice)}</TableCell>
                      <TableCell>
                        <div className={`flex items-center gap-2 ${isLow ? 'text-red-500 font-medium' : ''}`}>
                          {p.currentStock} {p.unit}
                          {isLow && <AlertTriangle className="w-4 h-4" />}
                        </div>
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-2">
                          <Button asChild variant="outline" size="sm"><Link href={`/products/${p.id}`}>View</Link></Button>
                          <Button variant="outline" size="sm" title={`Print barcode label for ${p.name}`}
                            onClick={() => {
                              const copies = Number(prompt(`How many labels for ${p.name}?`, "1")) || 1;
                              if (!printBarcodeLabels([p], Math.min(100, Math.max(1, copies)))) toast.error("Allow popups to print labels");
                            }}>
                            <Barcode className="w-4 h-4" />
                          </Button>
                          {isAdmin && (
                            <>
                              <Button asChild variant="ghost" size="icon" aria-label={`Edit ${p.name}`}><Link href={`/products/${p.id}/edit`}>
                                  <Edit className="w-4 h-4" />
                                </Link></Button>
                              <Button variant="ghost" size="icon" aria-label={`Delete ${p.name}`} className="text-red-500" onClick={() => handleDelete(p.id)}>
                                <Trash2 className="w-4 h-4" />
                              </Button>
                            </>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        )}

        <div className="flex justify-between items-center mt-6">
          <Button disabled={page === 1} onClick={() => setPage((p) => p - 1)} variant="outline">Previous</Button>
          <span className="text-sm text-gray-500">Page {page} of {totalPages}</span>
          <Button disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)} variant="outline">Next</Button>
        </div>
      </Card>
    </div>
  );
}
