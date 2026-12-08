import { Check } from "lucide-react";
import type { Language } from "@/lib/inventory";
import { learningTemplateLabels, type LearningInventoryTemplate } from "@/lib/public-learning";
import { CopyLearningTemplate } from "./copy-learning-template";

export function Step10InventoryTemplate({
  template,
  language,
}: {
  template: LearningInventoryTemplate;
  language: Language;
}) {
  return (
    <section className="public-learning-practice public-learning-template" aria-labelledby="step10-template-title">
      <h2 id="step10-template-title">{template.title}</h2>
      <ul>
        {template.rows.map(({ prompt }) => (
          <li key={prompt}><Check size={17} aria-hidden="true" />{prompt}</li>
        ))}
      </ul>
      <CopyLearningTemplate
        text={template.rows.map(({ prompt }) => prompt).join("\n\n")}
        labels={learningTemplateLabels[language]}
      />

      <h3>{template.exampleTitle}</h3>
      <dl>
        {template.rows.map(({ prompt, example }) => (
          <div key={prompt}>
            <dt>{prompt}</dt>
            <dd>{example}</dd>
          </div>
        ))}
      </dl>
      <a className="button button-primary" href={`/demo?step=10&lang=${language}`}>
        {template.demoLabel}
      </a>
    </section>
  );
}
