import { Server, ServerCredentials } from "@grpc/grpc-js";

const SERVICES = { traces: "trace.v1.TraceService", metrics: "metrics.v1.MetricsService", logs: "logs.v1.LogsService" };
type Signal = keyof typeof SERVICES;

/**
 * Minimal OTLP/gRPC collector. It keeps the raw protobuf requests: protobuf stores
 * strings as plain UTF-8, so names can be asserted on without decoding.
 */
export async function startOtlpCollector() {
  const received: Record<Signal, Buffer[]> = { traces: [], metrics: [], logs: [] };
  const server = new Server();
  const raw = (bytes: Buffer) => bytes;

  for (const [signal, service] of Object.entries(SERVICES) as [Signal, string][]) {
    server.addService(
      {
        Export: {
          path: `/opentelemetry.proto.collector.${service}/Export`,
          requestStream: false,
          responseStream: false,
          requestSerialize: raw,
          requestDeserialize: raw,
          responseSerialize: raw,
          responseDeserialize: raw,
        },
      },
      {
        Export: (call: { request: Buffer }, done: (error: null, response: Buffer) => void) => {
          received[signal].push(call.request);
          done(null, Buffer.alloc(0));
        },
      },
    );
  }

  const port = await new Promise<number>((resolve, reject) => {
    server.bindAsync("127.0.0.1:0", ServerCredentials.createInsecure(), (error, bound) =>
      error ? reject(error) : resolve(bound),
    );
  });

  return {
    endpoint: `http://127.0.0.1:${port}`,
    text: (signal: Signal) => Buffer.concat(received[signal]).toString("latin1"),
    stop: () => server.forceShutdown(),
  };
}
