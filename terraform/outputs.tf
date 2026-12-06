output "app_url" {
  description = "Open this URL in your browser to access the live Bus Pass System"
  value       = "http://${aws_lb.app_alb.dns_name}"
}