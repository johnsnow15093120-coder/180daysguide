import { NextResponse } from "next/server";
import { getCurrentUserAndWorkspace } from "@/lib/session";

export async function GET() {
  const { user, workspace } = await getCurrentUserAndWorkspace();
  if (!user || !workspace) {
    return NextResponse.json({ user: null, workspace: null }, { status: 200 });
  }
  return NextResponse.json({
    user: { id: user.id, email: user.email, name: user.name },
    workspace: { id: workspace.id, name: workspace.name, slug: workspace.slug },
  });
}
