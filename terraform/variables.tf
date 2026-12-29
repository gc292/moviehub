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

variable "allowed_cidrs" {
  type        = list(string)
  description = "Trusted IPv4 networks for SSH, the Kubernetes API and application access."
  validation {
    condition     = length(var.allowed_cidrs) > 0 && alltrue([for cidr in var.allowed_cidrs : can(cidrnetmask(cidr)) && !endswith(cidr, "/0")])
    error_message = "Supply at least one trusted IPv4 CIDR. The default route is not allowed."
  }
}
