import { runAgentLoop } from "./node_modules/@mariozechner/pi-agent-core/dist/agent-loop.js";
import { AssistantMessageEventStream } from "@mariozechner/pi-ai";
window.runPiReview = async (evidence, transport) => {
  const user = { role:"user", content:evidence, timestamp:Date.now() };
  const context = { systemPrompt:"审图证据已由鸿蒙原生层绑定", messages:[], tools:[] };
  const stream = () => {
    const events = new AssistantMessageEventStream();
    Promise.resolve().then(transport).then(
      (answer) => events.push({type:"done",message:{role:"assistant",content:[{type:"text",text:answer}],stopReason:"stop"}}),
      (error) => events.push({type:"error",error:{role:"assistant",content:[],stopReason:"error",errorMessage:error.message}}),
    );
    return events;
  };
  const messages = await runAgentLoop([user],context,{model:{provider:"kantu-native"},convertToLlm:(items)=>items},()=>{},undefined,stream);
  const answer = messages.at(-1);
  if(answer.stopReason!=="stop")throw Error(answer.errorMessage || "Pi 审图未完成");
  return answer.content[0].text;
};
