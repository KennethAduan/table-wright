import { Accordion, Accordions } from "fumadocs-ui/components/accordion";
import { Step, Steps } from "fumadocs-ui/components/steps";
import { Tab, Tabs } from "fumadocs-ui/components/tabs";
import defaultMdxComponents from "fumadocs-ui/mdx";
import type { MDXComponents } from "mdx/types";
import { AgentPrompt } from "@/components/agent-prompt";
import { CodeBlockWithCopy } from "@/components/code-block-copy";
import { DocsDemo } from "@/components/demo/docs-demo";
import { OldInstallHashes } from "@/components/old-install-hashes";
import { OpenBaseTab } from "@/components/open-base-tab";
import { FirstTable } from "@/examples/data-table/live-first-table";

export function getMDXComponents(components?: MDXComponents) {
  return {
    ...defaultMdxComponents,
    Accordion,
    Accordions,
    AgentPrompt,
    DocsDemo,
    FirstTable,
    OldInstallHashes,
    OpenBaseTab,
    pre: CodeBlockWithCopy,
    Step,
    Steps,
    Tab,
    Tabs,
    ...components,
  } satisfies MDXComponents;
}

export const useMDXComponents = getMDXComponents;

declare global {
  type MDXProvidedComponents = ReturnType<typeof getMDXComponents>;
}
