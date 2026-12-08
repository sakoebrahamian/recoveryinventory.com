import type { ReactNode } from "react";
import type { Language } from "@/lib/languages";
import type { LearningPractice } from "@/lib/learning-practice";
import { learningTemplateLabels } from "@/lib/public-learning";
import { reflectionText } from "@/lib/reflection-copy";
import { CopyLearningTemplate } from "./copy-learning-template";

export function LearningPracticeSection({
  id,
  copy,
  language,
  children,
}: {
  id: string;
  copy: LearningPractice;
  language: Language;
  children?: ReactNode;
}) {
  const items = copy.prompts ?? copy.steps;
  const className = "public-learning-context public-learning-exercise" + (
    items ? " public-learning-practice public-learning-template" : ""
  );

  return (
    <section id={id} className={className} aria-labelledby={id + "-title"}>
      <h2 id={id + "-title"}>{copy.title}</h2>
      {copy.intro.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
      {items && <ol>{items.map((item) => <li key={item}>{item}</li>)}</ol>}
      {copy.prompts && (
        <CopyLearningTemplate text={copy.prompts.join("\n")} labels={learningTemplateLabels[language]} />
      )}
      {copy.example && (
        <>
          <h3>{copy.exampleTitle ?? reflectionText(language, "fictionalExample")}</h3>
          <dl>
            {copy.example.map(([label, answer]) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd>{answer}</dd>
              </div>
            ))}
          </dl>
        </>
      )}
      {copy.closing && <p>{copy.closing}</p>}
      {children}
    </section>
  );
}
