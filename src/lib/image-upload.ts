// Browser-side image upload helper: validate, downscale and return a
// data URL small enough to store in the database (profile picture /
// company logo). Keeps aspect ratio; PNG stays PNG (logo transparency),
// everything else becomes JPEG.

export async function fileToResizedDataUrl(file: File, maxSize = 512): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Please choose an image file');
  }
  if (file.size > 5 * 1024 * 1024) {
    throw new Error('Image is too large. Please choose one under 5 MB');
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error('Could not read that image'));
      image.src = objectUrl;
    });

    const scale = Math.min(1, maxSize / Math.max(img.naturalWidth, img.naturalHeight));
    const width = Math.max(1, Math.round(img.naturalWidth * scale));
    const height = Math.max(1, Math.round(img.naturalHeight * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Could not process that image');
    ctx.drawImage(img, 0, 0, width, height);

    const isPng = file.type === 'image/png';
    let dataUrl = isPng ? canvas.toDataURL('image/png') : canvas.toDataURL('image/jpeg', 0.85);
    // Very detailed PNGs can still be big; fall back to JPEG if needed.
    if (dataUrl.length > 700_000) {
      dataUrl = canvas.toDataURL('image/jpeg', 0.8);
    }
    return dataUrl;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
