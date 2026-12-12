(() => {
  // node_modules/@mariozechner/pi-ai/dist/utils/event-stream.js
  var EventStream = class {
    isComplete;
    extractResult;
    queue = [];
    waiting = [];
    done = false;
    finalResultPromise;
    resolveFinalResult;
    constructor(isComplete, extractResult) {
      this.isComplete = isComplete;
      this.extractResult = extractResult;
      this.finalResultPromise = new Promise((resolve) => {
        this.resolveFinalResult = resolve;
      });
    }
    push(event) {
      if (this.done)
        return;
      if (this.isComplete(event)) {
        this.done = true;
        this.resolveFinalResult(this.extractResult(event));
      }
      const waiter = this.waiting.shift();
      if (waiter) {
        waiter({ value: event, done: false });
      } else {
        this.queue.push(event);
      }
    }
    end(result) {
      this.done = true;
      if (result !== void 0) {
        this.resolveFinalResult(result);
      }
      while (this.waiting.length > 0) {
        const waiter = this.waiting.shift();
        waiter({ value: void 0, done: true });
      }
    }
    async *[Symbol.asyncIterator]() {
      while (true) {
        if (this.queue.length > 0) {
          yield this.queue.shift();
        } else if (this.done) {
          return;
        } else {
          const result = await new Promise((resolve) => this.waiting.push(resolve));
          if (result.done)
            return;
          yield result.value;
        }
      }
    }
    result() {
      return this.finalResultPromise;
    }
  };
  var AssistantMessageEventStream = class extends EventStream {
    constructor() {
      super((event) => event.type === "done" || event.type === "error", (event) => {
        if (event.type === "done") {
          return event.message;
        } else if (event.type === "error") {
          return event.error;
        }
        throw new Error("Unexpected event type for final result");
      });
    }
  };

  // pi-adapter.mjs
  function streamSimple() {
    throw Error("\u4EC5\u5141\u8BB8\u9E3F\u8499\u539F\u751F\u91C7\u4E86\u4E48\u4F20\u8F93");
  }
  function validateToolArguments() {
    throw Error("\u6A21\u578B\u6CA1\u6709\u901A\u7528\u5DE5\u5177\u6743\u9650");
  }

  // node_modules/@mariozechner/pi-agent-core/dist/agent-loop.js
  async function runAgentLoop(prompts, context, config, emit, signal, streamFn) {
    const newMessages = [...prompts];
    const currentContext = {
      ...context,
      messages: [...context.messages, ...prompts]
    };
    await emit({ type: "agent_start" });
    await emit({ type: "turn_start" });
    for (const prompt of prompts) {
      await emit({ type: "message_start", message: prompt });
      await emit({ type: "message_end", message: prompt });
    }
    await runLoop(currentContext, newMessages, config, signal, emit, streamFn);
    return newMessages;
  }
  async function runLoop(currentContext, newMessages, config, signal, emit, streamFn) {
    let firstTurn = true;
    let pendingMessages = await config.getSteeringMessages?.() || [];
    while (true) {
      let hasMoreToolCalls = true;
      while (hasMoreToolCalls || pendingMessages.length > 0) {
        if (!firstTurn) {
          await emit({ type: "turn_start" });
        } else {
          firstTurn = false;
        }
        if (pendingMessages.length > 0) {
          for (const message2 of pendingMessages) {
            await emit({ type: "message_start", message: message2 });
            await emit({ type: "message_end", message: message2 });
            currentContext.messages.push(message2);
            newMessages.push(message2);
          }
          pendingMessages = [];
        }
        const message = await streamAssistantResponse(currentContext, config, signal, emit, streamFn);
        newMessages.push(message);
        if (message.stopReason === "error" || message.stopReason === "aborted") {
          await emit({ type: "turn_end", message, toolResults: [] });
          await emit({ type: "agent_end", messages: newMessages });
          return;
        }
        const toolCalls = message.content.filter((c) => c.type === "toolCall");
        hasMoreToolCalls = toolCalls.length > 0;
        const toolResults = [];
        if (hasMoreToolCalls) {
          toolResults.push(...await executeToolCalls(currentContext, message, config, signal, emit));
          for (const result of toolResults) {
            currentContext.messages.push(result);
            newMessages.push(result);
          }
        }
        await emit({ type: "turn_end", message, toolResults });
        pendingMessages = await config.getSteeringMessages?.() || [];
      }
      const followUpMessages = await config.getFollowUpMessages?.() || [];
      if (followUpMessages.length > 0) {
        pendingMessages = followUpMessages;
        continue;
      }
      break;
    }
    await emit({ type: "agent_end", messages: newMessages });
  }
  async function streamAssistantResponse(context, config, signal, emit, streamFn) {
    let messages = context.messages;
    if (config.transformContext) {
      messages = await config.transformContext(messages, signal);
    }
    const llmMessages = await config.convertToLlm(messages);
    const llmContext = {
      systemPrompt: context.systemPrompt,
      messages: llmMessages,
      tools: context.tools
    };
    const streamFunction = streamFn || streamSimple;
    const resolvedApiKey = (config.getApiKey ? await config.getApiKey(config.model.provider) : void 0) || config.apiKey;
    const response = await streamFunction(config.model, llmContext, {
      ...config,
      apiKey: resolvedApiKey,
      signal
    });
    let partialMessage = null;
    let addedPartial = false;
    for await (const event of response) {
      switch (event.type) {
        case "start":
          partialMessage = event.partial;
          context.messages.push(partialMessage);
          addedPartial = true;
          await emit({ type: "message_start", message: { ...partialMessage } });
          break;
        case "text_start":
        case "text_delta":
        case "text_end":
        case "thinking_start":
        case "thinking_delta":
        case "thinking_end":
        case "toolcall_start":
        case "toolcall_delta":
        case "toolcall_end":
          if (partialMessage) {
            partialMessage = event.partial;
            context.messages[context.messages.length - 1] = partialMessage;
            await emit({
              type: "message_update",
              assistantMessageEvent: event,
              message: { ...partialMessage }
            });
          }
          break;
        case "done":
        case "error": {
          const finalMessage2 = await response.result();
          if (addedPartial) {
            context.messages[context.messages.length - 1] = finalMessage2;
          } else {
            context.messages.push(finalMessage2);
          }
          if (!addedPartial) {
            await emit({ type: "message_start", message: { ...finalMessage2 } });
          }
          await emit({ type: "message_end", message: finalMessage2 });
          return finalMessage2;
        }
      }
    }
    const finalMessage = await response.result();
    if (addedPartial) {
      context.messages[context.messages.length - 1] = finalMessage;
    } else {
      context.messages.push(finalMessage);
      await emit({ type: "message_start", message: { ...finalMessage } });
    }
    await emit({ type: "message_end", message: finalMessage });
    return finalMessage;
  }
  async function executeToolCalls(currentContext, assistantMessage, config, signal, emit) {
    const toolCalls = assistantMessage.content.filter((c) => c.type === "toolCall");
    if (config.toolExecution === "sequential") {
      return executeToolCallsSequential(currentContext, assistantMessage, toolCalls, config, signal, emit);
    }
    return executeToolCallsParallel(currentContext, assistantMessage, toolCalls, config, signal, emit);
  }
  async function executeToolCallsSequential(currentContext, assistantMessage, toolCalls, config, signal, emit) {
    const results = [];
    for (const toolCall of toolCalls) {
      await emit({
        type: "tool_execution_start",
        toolCallId: toolCall.id,
        toolName: toolCall.name,
        args: toolCall.arguments
      });
      const preparation = await prepareToolCall(currentContext, assistantMessage, toolCall, config, signal);
      if (preparation.kind === "immediate") {
        results.push(await emitToolCallOutcome(toolCall, preparation.result, preparation.isError, emit));
      } else {
        const executed = await executePreparedToolCall(preparation, signal, emit);
        results.push(await finalizeExecutedToolCall(currentContext, assistantMessage, preparation, executed, config, signal, emit));
      }
    }
    return results;
  }
  async function executeToolCallsParallel(currentContext, assistantMessage, toolCalls, config, signal, emit) {
    const results = [];
    const runnableCalls = [];
    for (const toolCall of toolCalls) {
      await emit({
        type: "tool_execution_start",
        toolCallId: toolCall.id,
        toolName: toolCall.name,
        args: toolCall.arguments
      });
      const preparation = await prepareToolCall(currentContext, assistantMessage, toolCall, config, signal);
      if (preparation.kind === "immediate") {
        results.push(await emitToolCallOutcome(toolCall, preparation.result, preparation.isError, emit));
      } else {
        runnableCalls.push(preparation);
      }
    }
    const runningCalls = runnableCalls.map((prepared) => ({
      prepared,
      execution: executePreparedToolCall(prepared, signal, emit)
    }));
    for (const running of runningCalls) {
      const executed = await running.execution;
      results.push(await finalizeExecutedToolCall(currentContext, assistantMessage, running.prepared, executed, config, signal, emit));
    }
    return results;
  }
  async function prepareToolCall(currentContext, assistantMessage, toolCall, config, signal) {
    const tool = currentContext.tools?.find((t) => t.name === toolCall.name);
    if (!tool) {
      return {
        kind: "immediate",
        result: createErrorToolResult(`Tool ${toolCall.name} not found`),
        isError: true
      };
    }
    try {
      const validatedArgs = validateToolArguments(tool, toolCall);
      if (config.beforeToolCall) {
        const beforeResult = await config.beforeToolCall({
          assistantMessage,
          toolCall,
          args: validatedArgs,
          context: currentContext
        }, signal);
        if (beforeResult?.block) {
          return {
            kind: "immediate",
            result: createErrorToolResult(beforeResult.reason || "Tool execution was blocked"),
            isError: true
          };
        }
      }
      return {
        kind: "prepared",
        toolCall,
        tool,
        args: validatedArgs
      };
    } catch (error) {
      return {
        kind: "immediate",
        result: createErrorToolResult(error instanceof Error ? error.message : String(error)),
        isError: true
      };
    }
  }
  async function executePreparedToolCall(prepared, signal, emit) {
    const updateEvents = [];
    try {
      const result = await prepared.tool.execute(prepared.toolCall.id, prepared.args, signal, (partialResult) => {
        updateEvents.push(Promise.resolve(emit({
          type: "tool_execution_update",
          toolCallId: prepared.toolCall.id,
          toolName: prepared.toolCall.name,
          args: prepared.toolCall.arguments,
          partialResult
        })));
      });
      await Promise.all(updateEvents);
      return { result, isError: false };
    } catch (error) {
      await Promise.all(updateEvents);
      return {
        result: createErrorToolResult(error instanceof Error ? error.message : String(error)),
        isError: true
      };
    }
  }
  async function finalizeExecutedToolCall(currentContext, assistantMessage, prepared, executed, config, signal, emit) {
    let result = executed.result;
    let isError = executed.isError;
    if (config.afterToolCall) {
      const afterResult = await config.afterToolCall({
        assistantMessage,
        toolCall: prepared.toolCall,
        args: prepared.args,
        result,
        isError,
        context: currentContext
      }, signal);
      if (afterResult) {
        result = {
          content: afterResult.content ?? result.content,
          details: afterResult.details ?? result.details
        };
        isError = afterResult.isError ?? isError;
      }
    }
    return await emitToolCallOutcome(prepared.toolCall, result, isError, emit);
  }
  function createErrorToolResult(message) {
    return {
      content: [{ type: "text", text: message }],
      details: {}
    };
  }
  async function emitToolCallOutcome(toolCall, result, isError, emit) {
    await emit({
      type: "tool_execution_end",
      toolCallId: toolCall.id,
      toolName: toolCall.name,
      result,
      isError
    });
    const toolResultMessage = {
      role: "toolResult",
      toolCallId: toolCall.id,
      toolName: toolCall.name,
      content: result.content,
      details: result.details,
      isError,
      timestamp: Date.now()
    };
    await emit({ type: "message_start", message: toolResultMessage });
    await emit({ type: "message_end", message: toolResultMessage });
    return toolResultMessage;
  }

  // mobile-pi.mjs
  window.runPiReview = async (evidence, transport) => {
    const user = { role: "user", content: evidence, timestamp: Date.now() };
    const context = { systemPrompt: "\u5BA1\u56FE\u8BC1\u636E\u5DF2\u7531\u9E3F\u8499\u539F\u751F\u5C42\u7ED1\u5B9A", messages: [], tools: [] };
    const stream = () => {
      const events = new AssistantMessageEventStream();
      Promise.resolve().then(transport).then(
        (answer2) => events.push({ type: "done", message: { role: "assistant", content: [{ type: "text", text: answer2 }], stopReason: "stop" } }),
        (error) => events.push({ type: "error", error: { role: "assistant", content: [], stopReason: "error", errorMessage: error.message } })
      );
      return events;
    };
    const messages = await runAgentLoop([user], context, { model: { provider: "kantu-native" }, convertToLlm: (items) => items }, () => {
    }, void 0, stream);
    const answer = messages.at(-1);
    if (answer.stopReason !== "stop") throw Error(answer.errorMessage || "Pi \u5BA1\u56FE\u672A\u5B8C\u6210");
    return answer.content[0].text;
  };
})();
