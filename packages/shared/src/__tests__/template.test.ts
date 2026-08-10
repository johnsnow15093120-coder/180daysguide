import { describe, expect, it } from "vitest";
import { renderTemplate, extractTemplateVariables, leadToTemplateVariables } from "../personalization/template";

describe("renderTemplate", () => {
  it("substitutes known variables", () => {
    const out = renderTemplate("Hi {{first_name}}, I noticed {{company}} is hiring.", {
      first_name: "Sarah",
      company: "Acme",
    });
    expect(out).toBe("Hi Sarah, I noticed Acme is hiring.");
  });

  it("falls back to blank for missing variables instead of leaving the placeholder", () => {
    const out = renderTemplate("Hi {{first_name}}, {{missing_field}} end.", { first_name: "Sarah" });
    expect(out).toBe("Hi Sarah,  end.");
  });

  it("extracts variable names from a template", () => {
    const vars = extractTemplateVariables("{{first_name}} at {{company}} in {{industry}}");
    expect(vars.sort()).toEqual(["company", "first_name", "industry"]);
  });

  it("maps a lead record to template variables with sensible fallbacks", () => {
    const vars = leadToTemplateVariables({ firstName: null, company: null, customFields: { plan: "Pro" } });
    expect(vars.first_name).toBe("there");
    expect(vars.company).toBe("your company");
    expect(vars.plan).toBe("Pro");
  });
});
