variable "project_id" {
  type        = string
  description = "GCP project ID"
}

variable "region" {
  type    = string
  default = "us-central1"
}

variable "zone" {
  type    = string
  default = "us-central1-a"
}

variable "worker_count" {
  type    = number
  default = 2
}

variable "control_plane_machine_type" {
  type    = string
  default = "e2-medium"
}

variable "worker_machine_type" {
  type    = string
  default = "e2-standard-4"
}

variable "inference_machine_type" {
  type    = string
  default = "e2-highcpu-16"
}

variable "ssh_pub_key_path" {
  type    = string
  default = "~/.ssh/id_rsa.pub"
}
