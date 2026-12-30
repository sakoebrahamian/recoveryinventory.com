/** Sent to the site owner in English, whatever language the page was in. */
export const organizationTypes = [
  "Treatment center",
  "Sober living home",
  "Recovery community organization",
  "College recovery program",
  "Counseling or therapy practice",
  "Workplace or professional program",
  "Other",
] as const;

export type OrganizationsFormCopy = {
  title: string;
  intro: string;
  name: string;
  type: string;
  chooseType: string;
  /** Same order as organizationTypes. */
  types: readonly [string, string, string, string, string, string, string];
  people: string;
  message: string;
  submit: string;
  sent: string;
};
