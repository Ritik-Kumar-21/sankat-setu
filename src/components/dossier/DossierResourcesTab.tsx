import { useMemo, useState } from "react";
import { Building2, ExternalLink, ShieldCheck } from "lucide-react";
import { VERIFIED_RESOURCES } from "@/data/verified-resources";
import { sanitizeTelHref } from "@/lib/errors";
import { UI_COPY, getLocalizedResourceTag } from "@/lib/i18n";
import type { MatchedResource, RegionCode, UiLocale } from "@/lib/types";

interface DossierResourcesTabProps {
  uiLocale: UiLocale;
  region: RegionCode;
  matchedResources: MatchedResource[];
  authorityRoles?: string[];
}

export function DossierResourcesTab({
  uiLocale,
  region,
  matchedResources,
  authorityRoles = [],
}: DossierResourcesTabProps) {
  const copy = UI_COPY[uiLocale];
  const [showAllDirectory, setShowAllDirectory] = useState(false);

  const directoryForRegion = useMemo(
    () =>
      VERIFIED_RESOURCES.filter(
        (item) => item.region === region || item.region === "GLOBAL",
      ),
    [region],
  );

  return (
    <div className="space-y-5">
      <div>
        <h3 className="text-[15px] font-semibold text-[var(--text-primary)]">
          {copy.verifiedContactsTitle}
        </h3>
        <p className="mt-1 text-[13px] text-[var(--text-secondary)]">
          {copy.verifiedContactsSubtitle}
        </p>
      </div>

      {authorityRoles.length > 0 && (
        <div className="rounded-[10px] border border-[var(--border-hairline)] bg-[var(--bg-raised)]/55 px-3.5 py-2.5">
          <p className="text-[12px] font-semibold text-[var(--text-primary)]">
            {copy.authorityRolesTitle}
          </p>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {authorityRoles.map((role, idx) => (
              <span
                key={idx}
                className="rounded-[6px] border border-[var(--border-hairline)] bg-white px-2 py-0.5 text-[12px] text-[var(--text-secondary)]"
              >
                {role}
              </span>
            ))}
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        {matchedResources.map((res) => (
          <article
            key={res.id}
            className="flex flex-col justify-between rounded-[12px] border border-[var(--border-hairline)] bg-[var(--bg-page)] p-4"
          >
            <div>
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="inline-flex items-center gap-1 rounded-[4px] border border-[#16a34a]/25 bg-[#f0fdf4] px-1.5 py-0.5 text-[11px] font-medium text-[#166534]">
                    <ShieldCheck className="h-3 w-3" aria-hidden="true" />
                    <span>
                      {res.type === "statutory_helpline"
                        ? uiLocale === "hi"
                          ? "वैधानिक हेल्पलाइन"
                          : "Statutory Helpline"
                        : res.type === "government_portal"
                          ? uiLocale === "hi"
                            ? "आधिकारिक पोर्टल"
                            : "Official Portal"
                          : uiLocale === "hi"
                            ? "सत्यापित संस्था"
                            : "Verified NGO"}
                    </span>
                  </span>
                  <h4 className="mt-2 text-[14px] font-semibold text-[var(--text-primary)]">
                    {uiLocale === "hi" ? res.nameHi : res.name}
                  </h4>
                </div>

                {res.phone && (
                  <a
                    href={sanitizeTelHref(res.phone)}
                    className="calm-transition inline-flex min-h-[32px] shrink-0 items-center rounded-[8px] bg-[#1f1b16] px-3 py-1.5 font-mono-tabular text-[14px] font-medium text-[#fdfbf7] hover:bg-[#352f28]"
                  >
                    {res.phone}
                    <span className="sr-only"> — Call {res.name}</span>
                  </a>
                )}
              </div>

              <p className="mt-2 text-[13px] leading-relaxed text-[var(--text-secondary)]">
                {uiLocale === "hi" ? res.descriptionHi : res.description}
              </p>

              {uiLocale === "en" && res.phoneNote && (
                <p className="mt-2 text-[12px] text-[var(--text-muted)]">{res.phoneNote}</p>
              )}

              <div className="mt-3 flex flex-wrap gap-1.5">
                {res.matchedReasons.map((tag) => (
                  <span
                    key={tag}
                    className="rounded-[4px] border border-[var(--border-hairline)] bg-white px-2 py-0.5 text-[11px] text-[var(--text-secondary)]"
                  >
                    {getLocalizedResourceTag(tag, uiLocale)}
                  </span>
                ))}
              </div>
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-hairline)] pt-3 text-[11px] text-[var(--text-muted)]">
              <span>
                {res.coverage} · {res.availability}
              </span>
              <a
                href={res.website}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[24px] items-center gap-1 font-medium text-[var(--text-primary)] hover:text-[var(--accent)]"
              >
                <span>{res.website.replace(/^https?:\/\//, "")}</span>
                <span className="sr-only"> — {res.name} (opens in new tab)</span>
                <ExternalLink className="h-3 w-3" aria-hidden="true" />
              </a>
            </div>

            {res.requiresLocalLookup && (
              <p className="mt-2 text-[11px] text-[#92400e]">{copy.localLookupNote}</p>
            )}
          </article>
        ))}
      </div>

      <div className="border-t border-[var(--border-hairline)] pt-4">
        <button
          type="button"
          aria-expanded={showAllDirectory}
          onClick={() => setShowAllDirectory((prev) => !prev)}
          className="calm-transition inline-flex min-h-[34px] items-center gap-2 rounded-[8px] border border-[var(--border-strong)] bg-white px-3 py-1.5 text-[12px] font-medium text-[var(--text-primary)] hover:bg-[var(--bg-raised)]"
        >
          <Building2 className="h-4 w-4 text-[var(--text-muted)]" strokeWidth={1.5} aria-hidden="true" />
          <span>
            {showAllDirectory
              ? `${copy.hideDirectoryPrefix} ${region} ${copy.directoryLabel}`
              : `${copy.browseDirectoryPrefix} ${region} ${copy.directoryLabel} (${directoryForRegion.length})`}
          </span>
        </button>

        {showAllDirectory && (
          <div className="mt-3 overflow-x-auto rounded-[10px] border border-[var(--border-hairline)] bg-white">
            <table className="w-full border-collapse text-left text-[12px]">
              <thead>
                <tr className="border-b border-[var(--border-hairline)] bg-[var(--bg-raised)]/60 text-[var(--text-secondary)]">
                  <th scope="col" className="px-3 py-2 font-medium">
                    {copy.colOrganization}
                  </th>
                  <th scope="col" className="px-3 py-2 font-medium">
                    {copy.colNumber}
                  </th>
                  <th scope="col" className="px-3 py-2 font-medium">
                    {copy.colSource}
                  </th>
                </tr>
              </thead>
              <tbody>
                {directoryForRegion.map((item) => (
                  <tr
                    key={item.id}
                    className="border-b border-[var(--border-hairline)] last:border-none"
                  >
                    <td className="px-3 py-2 font-medium text-[var(--text-primary)]">
                      {uiLocale === "hi" ? item.nameHi : item.name}
                    </td>
                    <td className="px-3 py-2 font-mono-tabular text-[var(--text-primary)]">
                      {item.phone ?? copy.portalLookup}
                    </td>
                    <td className="px-3 py-2 text-[var(--text-secondary)]">
                      <a
                        href={item.verificationUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex min-h-[24px] items-center underline decoration-[var(--border-strong)] hover:text-[var(--accent)]"
                      >
                        {item.verificationSource}
                      </a>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
