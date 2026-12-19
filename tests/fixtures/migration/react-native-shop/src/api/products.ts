export async function fetchProducts(): Promise<{ id: string; name: string }[]> {
  const res = await fetch("https://api.example.invalid/products");
  return (await res.json()) as { id: string; name: string }[];
}
