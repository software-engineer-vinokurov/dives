import { trace } from "@opentelemetry/api";
import { afterAll, expect, test, vi } from "vitest";

import { startOtlpCollector } from "./helpers/otlp-collector";

const collector = await startOtlpCollector();

afterAll(() => {
  collector.stop();
  vi.unstubAllEnvs();
});

test("the notification worker exports traces and metrics over OTLP", async () => {
  vi.stubEnv("OTEL_SDK_DISABLED", "false");
  vi.stubEnv("OTEL_EXPORTER_OTLP_ENDPOINT", collector.endpoint);
  vi.stubEnv("OTEL_EXPORTER_OTLP_TRACES_ENDPOINT", collector.endpoint);
  vi.stubEnv("OTEL_SERVICE_NAME", "otel-worker-test");

  const { bootstrapOpenTelemetry, shutdownOpenTelemetry, recordCronjobStart } = await import("../../scripts/notifications/otel.mjs");
  bootstrapOpenTelemetry();
  trace.getTracer("otel-worker-test").startSpan("otel-worker-span").end();
  recordCronjobStart({ "test.run": "otel-export" });
  await shutdownOpenTelemetry();

  expect(collector.text("traces")).toContain("otel-worker-span");
  expect(collector.text("metrics")).toContain("cronjob.starts");
  expect(collector.text("metrics")).toContain("otel-worker-test");
}, 30_000);
