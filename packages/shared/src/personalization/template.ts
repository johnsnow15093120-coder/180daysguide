export type TemplateVariables = {
  first_name?: string | null;
  last_name?: string | null;
  company?: string | null;
  job_title?: string | null;
  industry?: string | null;
  website?: string | null;
  location?: string | null;
  [customField: string]: string | null | undefined;
};

const VARIABLE_PATTERN = /\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g;

/** Renders {{variable}} placeholders using lead + custom fields. Unknown variables fall back to a graceful blank. */
export function renderTemplate(source: string, variables: TemplateVariables): string {
  return source.replace(VARIABLE_PATTERN, (_match, key: string) => {
    const value = variables[key];
    return value != null && value !== "" ? value : "";
  });
}

export function extractTemplateVariables(source: string): string[] {
  const found = new Set<string>();
  let match: RegExpExecArray | null;
  const re = new RegExp(VARIABLE_PATTERN);
  while ((match = re.exec(source)) !== null) {
    found.add(match[1]);
  }
  return Array.from(found);
}

export function leadToTemplateVariables(lead: {
  firstName?: string | null;
  lastName?: string | null;
  company?: string | null;
  jobTitle?: string | null;
  industry?: string | null;
  website?: string | null;
  location?: string | null;
  customFields?: unknown;
}): TemplateVariables {
  const customFields =
    lead.customFields && typeof lead.customFields === "object"
      ? (lead.customFields as Record<string, string>)
      : {};
  return {
    first_name: lead.firstName ?? "there",
    last_name: lead.lastName ?? "",
    company: lead.company ?? "your company",
    job_title: lead.jobTitle ?? "",
    industry: lead.industry ?? "",
    website: lead.website ?? "",
    location: lead.location ?? "",
    ...customFields,
  };
}
