terraform {
  required_providers {
    google = {
      source  = "hashicorp/google"
      version = "~> 5.0"
    }
  }
}

provider "google" {
  project = var.project_id
  region  = var.region
  zone    = var.zone
}

resource "google_compute_network" "vpc" {
  name                    = "psia-k8s-vpc"
  auto_create_subnetworks = false
}

resource "google_compute_subnetwork" "subnet" {
  name          = "psia-k8s-subnet"
  ip_cidr_range = "10.10.0.0/24"
  region        = var.region
  network       = google_compute_network.vpc.id
}

resource "google_compute_firewall" "allow_internal" {
  name    = "psia-k8s-allow-internal"
  network = google_compute_network.vpc.id

  allow {
    protocol = "tcp"
    ports    = ["0-65535"]
  }
  allow {
    protocol = "udp"
    ports    = ["0-65535"]
  }
  allow {
    protocol = "icmp"
  }

  source_ranges = ["10.10.0.0/24"]
}

resource "google_compute_firewall" "allow_ssh" {
  name    = "psia-k8s-allow-ssh"
  network = google_compute_network.vpc.id

  allow {
    protocol = "tcp"
    ports    = ["22"]
  }

  source_ranges = var.allowed_cidrs
  target_tags   = ["k8s-node"]
}

resource "google_compute_firewall" "allow_k8s_api" {
  name    = "psia-k8s-allow-api"
  network = google_compute_network.vpc.id

  allow {
    protocol = "tcp"
    ports    = ["6443"]
  }

  source_ranges = var.allowed_cidrs
  target_tags   = ["k8s-control-plane"]
}

resource "google_compute_firewall" "allow_ingress_http" {
  name    = "psia-k8s-allow-http"
  network = google_compute_network.vpc.id

  allow {
    protocol = "tcp"
    ports    = ["80", "443", "30000-32767"]
  }

  source_ranges = var.allowed_cidrs
  target_tags   = ["k8s-node"]
}

# Static external IPs so stopping/starting a VM keeps
# the same address. kubeadm bakes the control-plane's external IP into the
# API server cert's SAN list at init time, and Ansible's SSH inventory /
# fetched kubeconfig both key off these addresses too — an ephemeral IP
# would silently break all three on the next restart.
resource "google_compute_address" "control_plane" {
  name   = "psia-k8s-control-plane-ip"
  region = var.region
}

resource "google_compute_address" "worker" {
  count  = var.worker_count
  name   = "psia-k8s-worker-${count.index}-ip"
  region = var.region
}

resource "google_compute_address" "inference" {
  name   = "psia-k8s-inference-ip"
  region = var.region
}

resource "google_compute_instance" "control_plane" {
  name         = "psia-k8s-control-plane"
  machine_type = var.control_plane_machine_type
  tags         = ["k8s-node", "k8s-control-plane"]

  boot_disk {
    initialize_params {
      image = "ubuntu-os-cloud/ubuntu-2204-lts"
      size  = 30
    }
  }

  network_interface {
    subnetwork = google_compute_subnetwork.subnet.id
    access_config {
      nat_ip = google_compute_address.control_plane.address
    }
  }

  metadata = {
    ssh-keys = "ubuntu:${file(var.ssh_pub_key_path)}"
  }
}

resource "google_compute_instance" "worker" {
  count                     = var.worker_count
  name                      = "psia-k8s-worker-${count.index}"
  machine_type              = var.worker_machine_type
  tags                      = ["k8s-node", "k8s-worker"]
  allow_stopping_for_update = true

  boot_disk {
    initialize_params {
      image = "ubuntu-os-cloud/ubuntu-2204-lts"
      size  = 30
    }
  }

  network_interface {
    subnetwork = google_compute_subnetwork.subnet.id
    access_config {
      nat_ip = google_compute_address.worker[count.index].address
    }
  }

  metadata = {
    ssh-keys = "ubuntu:${file(var.ssh_pub_key_path)}"
  }
}

# Dedicated, bigger node for Ollama -- the only CPU-hungry workload here.
# Joins the cluster as an ordinary worker (same tags, same Ansible
# [workers] group); k8s/ollama/ollama-deployment.yaml prefers scheduling Ollama
# on it by hostname so the general workers stay right-sized for the
# lightweight services.
resource "google_compute_instance" "inference" {
  name                      = "psia-k8s-inference"
  machine_type              = var.inference_machine_type
  tags                      = ["k8s-node", "k8s-worker"]
  allow_stopping_for_update = true

  boot_disk {
    initialize_params {
      image = "ubuntu-os-cloud/ubuntu-2204-lts"
      size  = 30
    }
  }

  network_interface {
    subnetwork = google_compute_subnetwork.subnet.id
    access_config {
      nat_ip = google_compute_address.inference.address
    }
  }

  metadata = {
    ssh-keys = "ubuntu:${file(var.ssh_pub_key_path)}"
  }
}
