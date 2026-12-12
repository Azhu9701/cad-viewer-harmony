import React from "react";
import { createLibrary, defineComponent } from "@openuidev/react-lang";
import { z } from "zod";
const ReviewAdvice = defineComponent({
  name: "ReviewAdvice",
  description: "审图回复：讲人话，先给证据，再说明不确定性和人工复核动作。",
  props: z.object({
    evidence: z.string().describe("由原件支持的短句，引用 STEP 实体号"),
    uncertainty: z.string().describe("证据缺口和图模对应是否仍待复核"),
    next: z.string().describe("具体的人工复核动作"),
  }),
  component: ({ props }) => React.createElement("dl", { className: "review-advice" },
    ...[["核对结果", props.evidence], ["仍需确认", props.uncertainty], ["下一步", props.next]].map(([label, value]) =>
      React.createElement("div", { key: label }, React.createElement("dt", null, label), React.createElement("dd", null, value)))),
});
export const library = createLibrary({ components: [ReviewAdvice], root: "ReviewAdvice" });
