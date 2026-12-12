import React from "react";
import { createRoot } from "react-dom/client";
import { Renderer, createLibrary, defineComponent } from "@openuidev/react-lang";
import { z } from "zod";
import { library } from "./review-ui.mjs";
const roots = new WeakMap();
window.ReviewOpenUI = (response, target = document.getElementById("ai-openui")) => {
  if (!roots.has(target)) roots.set(target, createRoot(target));
  const root = roots.get(target);
  root.render(response ? React.createElement(Renderer, { library, response, isStreaming: false }) : null);
};

const ChatReply = defineComponent({
  name: "ChatReply",
  description: "工程对话回复与来源",
  props: z.object({ text: z.string(), sources: z.string() }),
  component: ({ props }) => React.createElement("div", { className: "engineering-answer" },
    ...props.text.split(/\n{2,}/).map((block, key) => React.createElement("div", { key, className: "engineering-paragraph" },
      ...block.split(/(\[[^\]\n]+\]\(https?:[^\s)]+\)|https?:[^\s<>]+|\*\*[^*]+\*\*)/g).map((part,i) => {
        const match = part.match(/^\[([^\]]+)\]\((https?:[^)]+)\)$/);
        if (match) return externalLink(match[2], match[1], i);
        if (/^https?:/.test(part)) {
          const url = part.replace(/[.,;。；，、）)]+$/, "");
          return React.createElement(React.Fragment, {key:i}, externalLink(url, "打开链接", 0), part.slice(url.length));
        }
        if (part.startsWith("**") && part.endsWith("**")) return React.createElement("strong", {key:i}, part.slice(2,-2));
        return part;
      }))),
    props.sources && React.createElement("details", {className:"engineering-citations"},
      React.createElement("summary", null, "本轮参考来源"),
      ...props.sources.split("\n").filter(Boolean).map((source, index) => {
        const match = source.match(/^(.*?)｜来源 (https?:\/\/[^｜\s]+)｜许可 (.*)$/);
        return React.createElement("div", {key:index,className:"engineering-source-item"},
          match ? React.createElement(React.Fragment, null, React.createElement("span", null, match[1]),
            externalLink(match[2], "打开参考原文", 0), React.createElement("small", null, match[3])) : source);
      }))),
});
function externalLink(url, label, key) {
  return React.createElement("a", {key, className:"engineering-link-icon", href:url, title:url,
    "aria-label":label, onClick:event=>{ event.preventDefault(); window.Harmony?.engineeringOpen(url); }},
    React.createElement("svg", {viewBox:"0 0 24 24", width:18, height:18, fill:"none", stroke:"currentColor", strokeWidth:1.8, "aria-hidden":true},
      React.createElement("path", {d:"M14 4h6v6m0-6-9 9m7 0v6H5V6h6"})));
}
const chatLibrary = createLibrary({components:[ChatReply], root:"ChatReply"});
window.EngineeringOpenUI = (target, text, sources = "") => {
  if (!roots.has(target)) roots.set(target, createRoot(target));
  const response = "root = ChatReply(" + JSON.stringify(text) + ", " + JSON.stringify(sources) + ")";
  roots.get(target).render(React.createElement(Renderer, {library:chatLibrary,response,isStreaming:false}));
};
