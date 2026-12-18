import { feature } from 'topojson-client';
import type { FeatureCollection, Geometry } from 'geojson';
type World = FeatureCollection<Geometry, { cc: string }>;
let source: Promise<World> | undefined;
export function geography() {
  return (source ||= fetch('/seyir-defteri/data/world.json')
    .then((r) => r.json())
    .then((t) => feature(t, t.objects.c) as unknown as World)
    .catch((e) => {
      source = undefined;
      throw e;
    }));
}
