output "control_plane_ip" {
  value = google_compute_instance.control_plane.network_interface[0].access_config[0].nat_ip
}

output "worker_ips" {
  value = [for w in google_compute_instance.worker : w.network_interface[0].access_config[0].nat_ip]
}

output "inference_ip" {
  value = google_compute_instance.inference.network_interface[0].access_config[0].nat_ip
}
