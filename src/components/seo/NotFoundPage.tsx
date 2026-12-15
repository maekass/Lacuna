import Link from "next/link";
import { WORKSPACES } from "@/lib/navigation/workspaces";

/** Shared copy for an unknown address. Both not-found routes use this. */
export default function NotFoundPage() {
  return (
    <div className="mx-auto max-w-xl px-4 py-16">
      <h1 className="text-2xl font-semibold text-lacuna-plum">
        Page not found
      </h1>
      <p className="mt-3 text-sm leading-relaxed text-lacuna-blue">
        No public Lacuna page is recorded at this address. The verified file is
        unchanged.
      </p>
      <h2 className="mt-8 text-base font-semibold text-lacuna-plum">
        Open a workspace
      </h2>
      <ul className="mt-3 space-y-2 text-sm">
        <li>
          <Link
            href="/"
            className="font-medium text-lacuna-plum underline underline-offset-2"
          >
            Home
          </Link>
        </li>
        {WORKSPACES.map((workspace) => (
          <li key={workspace.slug}>
            <Link
              href={workspace.href}
              className="font-medium text-lacuna-plum underline underline-offset-2"
            >
              {workspace.label}
            </Link>
            <span className="mt-0.5 block text-lacuna-blue/80">
              {workspace.description}
            </span>
          </li>
        ))}
      </ul>
      <p className="mt-6 text-sm leading-relaxed text-lacuna-blue">
        On a Lacuna page, Ctrl K, ⌘K, or / searches workspaces and verified
        deals.
      </p>
    </div>
  );
}
