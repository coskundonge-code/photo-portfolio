import { redirect } from 'next/navigation';

// Retain deep links from the old portfolio, including projects and individual photos.
export default function WorkPage({
  searchParams,
}: {
  searchParams: Record<string, string | string[] | undefined>;
}) {
  const params = new URLSearchParams();
  for (const [k, value] of Object.entries(searchParams)) {
    if (typeof value === 'string') params.set(k, value);
    else value?.forEach((v) => params.append(k, v));
  }
  redirect('/gallery' + (params.size ? '?' + params.toString() : ''));
}
