variable "project_id" {
  type        = string
  description = "GCP project ID"
}

variable "region" {
  type    = string
  default = "europe-west1"
}

variable "zone" {
  type    = string
  default = "europe-west1-b"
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
  default = "e2-medium"
}

variable "ssh_pub_key_path" {
  type    = string
  default = "~/.ssh/id_rsa.pub"
}
