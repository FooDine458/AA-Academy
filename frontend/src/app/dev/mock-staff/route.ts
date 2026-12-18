import { NextResponse } from "next/server";

import { publicStaffUser, seedStaffAccounts, type MockStaffAccount } from "@/mocks/staff";
import { dropStoreIfSeedChanged } from "@/mocks/store-seed";

// T5.2 mock store shared by every tab and browser profile on this dev server (localStorage
// is not shared with private windows). Dev + mock mode only; hidden in production builds.
const enabled =
  process.env.NODE_ENV !== "production" && process.env.NEXT_PUBLIC_API_MOCKING === "enabled";

type StaffRole = "coordinator" | "admin";
type Store = { accounts: MockStaffAccount[]; deletedEmails: string[]; nextNumber: number };
const globalStore = globalThis as typeof globalThis & { __aaMockStaff?: Store };

function store(): Store {
  dropStoreIfSeedChanged("__aaMockStaff", seedStaffAccounts);
  globalStore.__aaMockStaff ??= {
    accounts: seedStaffAccounts.map((account) => ({ ...account })),
    deletedEmails: [],
    nextNumber: 5,
  };
  return globalStore.__aaMockStaff;
}

const notFound = () => new Response("Not found", { status: 404 });

export async function GET() {
  if (!enabled) return notFound();
  const current = store();
  return NextResponse.json({ users: current.accounts, deletedEmails: current.deletedEmails });
}

export async function POST(request: Request) {
  if (!enabled) return notFound();
  const body = (await request.json().catch(() => null)) as {
    name?: string;
    email?: string;
    role?: StaffRole;
    password?: string;
  } | null;
  if (!body?.name || !body.email || !body.role || !body.password) {
    return NextResponse.json({ code: "invalid_body" }, { status: 400 });
  }

  const email = body.email.trim().toLowerCase();
  if (body.role !== "coordinator" && body.role !== "admin") {
    return NextResponse.json({ code: "invalid_body" }, { status: 400 });
  }
  const current = store();
  if (
    current.accounts.some((account) => account.email === email) ||
    email === "student@example.com"
  ) {
    return NextResponse.json({ code: "email_taken" }, { status: 409 });
  }

  const account: MockStaffAccount = {
    id: `usr-2026-${String(current.nextNumber++).padStart(5, "0")}`,
    name: body.name.trim(),
    email,
    role: body.role,
    createdAt: new Date().toISOString(),
    password: body.password,
  };
  current.accounts.unshift(account);
  current.deletedEmails = current.deletedEmails.filter((deleted) => deleted !== email);
  return NextResponse.json({ user: publicStaffUser(account) }, { status: 201 });
}

export async function DELETE(request: Request) {
  if (!enabled) return notFound();
  const id = new URL(request.url).searchParams.get("id");
  if (!id) return NextResponse.json({ code: "invalid_body" }, { status: 400 });
  const current = store();
  const account = current.accounts.find((item) => item.id === id);
  if (!account) return NextResponse.json({ code: "user_not_found" }, { status: 404 });
  current.accounts = current.accounts.filter((item) => item.id !== id);
  if (!current.deletedEmails.includes(account.email)) current.deletedEmails.push(account.email);
  return NextResponse.json(null);
}
