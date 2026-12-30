import { APP_VERSION } from "@/lib/version";

/** Small pill showing the deployed release, so each rollout is visibly distinct. */
export default function VersionBadge() {
  return (
    <span
      title={`Deployed release ${APP_VERSION}`}
      className="hidden sm:inline-flex items-center rounded-full border border-light-outline-variant bg-light-surface-container-lowest px-gutter-sm py-gutter-xs font-mono text-label-sm text-light-on-surface-variant"
    >
      v{APP_VERSION}
    </span>
  );
}
