import { NextResponse } from "next/server";
import { route } from "@/lib/api";
import { getStore } from "@/lib/store";

// Areas and active projects for pickers in the capture and edit sheets.
export const GET = route(async () => {
  const store = await getStore();
  const [areas, projects] = await Promise.all([store.listAreas(), store.listProjects()]);
  return NextResponse.json({
    areas,
    projects: projects.filter((p) => p.status === "active").map((p) => ({ id: p.id, name: p.name, area_id: p.area_id })),
  });
});
