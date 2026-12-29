# What changed under load?

These measurements come from two separate local Kubernetes experiments in October 2026. Both ran on a single physical host using kind. The results describe those runs of the academic project. Hardware, competing processes and later dependency changes can affect a repeat run.

## Reusing connections to the APIs

An early run of repeated recommendation reads produced connection failures at the frontend proxy. The [nginx upstream configuration](../frontend/nginx.conf) now reuses HTTP/1.1 connections to both Node.js APIs. Each worker can keep 16 idle connections per upstream. The four-second idle timeout expires before the five-second Node.js timeout. The [Kubernetes ConfigMap](../k8s/frontend/frontend-config.yaml) carries the same settings.

The follow-up run populated the cache with real Ollama inference during setup. A client inside the cluster then requested **cached recommendations** through the frontend Service. The load generator had a two-CPU limit and 512 MiB of memory. Each concurrency level had a 30-second warm-up and a 60-second measurement window. Autoscaling was capped at one replica.

| Concurrent clients | Successful requests/s | Median latency | p95 latency |
| ---: | ---: | ---: | ---: |
| 1 | 3,140 | 0.18 ms | 0.35 ms |
| 5 | 4,070 | 0.53 ms | 0.91 ms |
| 10 | 4,236 | 1.01 ms | 2.23 ms |
| 20 | 4,570 | 1.88 ms | 15.85 ms |

All **961,446 measured reads** passed HTTP, network and response validation checks. Doubling concurrency from 10 to 20 increased throughput by about 8% while p95 latency rose more than sevenfold. This path excludes public internet latency, browser rendering and model generation.

## Scaling the users service

A separate run exercised login and password hashing through the users ClusterIP Service. Four concurrent clients ran for three minutes during the autoscaling phase. The [HPA](../k8s/users-svc/users-svc-auto-scaling.yaml) used a low CPU target of 15% of a 100m CPU request to make scaling observable.

![Ready users service replicas rising from one to three, six and ten during the highlighted login load, then falling to one](images/autoscaling.svg)

The chart uses 122 observations, with the first sample as time zero. Ready replicas reached ten about 50 seconds after the autoscaling phase began. The last sample recorded one ready replica about five and a half minutes after the load ended. This demonstrates scale-out and scale-in on kind. Choosing a production target would require a latency objective and a cost budget.

## Monitoring

[Prometheus](../observability/prometheus/prometheus.yml) collects service counters and latency histograms. The [Grafana dashboard](../observability/grafana/dashboards/) below shows a separate example session. A panel with no data means the query returned no series for that window.

![Grafana panels for request rate, p95 latency, server errors, cache hits, CPU and memory](images/grafana.png)

For a new experiment, follow the [load demo](operations.md#load-demo) on an isolated installation. The included script generates mixed traffic, so its numbers are not directly comparable with the cache-only run.
