import { logs, metrics, trace } from "@opentelemetry/api";
import { afterAll, expect, test, vi } from "vitest";

import { startOtlpCollector } from "./helpers/otlp-collector";

const collector = await startOtlpCollector();

afterAll(() => {
  collector.stop();
  vi.unstubAllEnvs();
});

test("the app's OpenTelemetry setup exports traces, metrics and logs over OTLP", async () => {
  vi.stubEnv("OTEL_SDK_DISABLED", "false");
  vi.stubEnv("OTEL_EXPORTER_OTLP_ENDPOINT", collector.endpoint);
  vi.stubEnv("OTEL_EXPORTER_OTLP_TRACES_ENDPOINT", collector.endpoint);
  vi.stubEnv("OTEL_SERVICE_NAME", "otel-export-test");
  vi.stubEnv("OTEL_SERVICE_VERSION", "9.9.9-test");

  const { registerOpenTelemetry } = await import("../../lib/otel");
  await registerOpenTelemetry();

  trace.getTracer("otel-export-test").startSpan("otel-test-span").end();
  metrics.getMeter("otel-export-test").createCounter("otel.test.counter").add(1);
  logs.getLogger("otel-export-test").emit({ body: "otel-test-log-record" });

  // Shutdown flushes every batching processor and reader.
  const state = (globalThis as unknown as Record<string, { sdk: { shutdown(): Promise<void> } }>).__divesOtel;
  await state.sdk.shutdown();

  for (const [signal, name] of [
    ["traces", "otel-test-span"],
    ["metrics", "otel.test.counter"],
    ["logs", "otel-test-log-record"],
  ] as const) {
    expect(collector.text(signal), signal).toContain(name);
    expect(collector.text(signal), `${signal} resource`).toContain("otel-export-test");
    expect(collector.text(signal), `${signal} resource`).toContain("9.9.9-test");
  }
}, 30_000);
