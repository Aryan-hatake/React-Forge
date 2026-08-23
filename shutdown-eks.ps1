# shutdown-eks.ps1
# Run this when you're done working for the day/session.
# Deletes the EKS cluster entirely - this stops billing for:
#   - EKS control plane        (~$0.10/hr = ~$73/month)
#   - Worker node EC2 instances (varies by instance type/count)
#   - NAT Gateway               (~$0.045/hr + data processed)
#   - Load Balancer (from nginx ingress) (~$0.025/hr + data processed)
#
# Does NOT touch: S3 bucket, Cloudflare, ECR images (all cheap/free to leave running)
# so your frontend at www.react-forge.me stays live and your Docker images
# stay pushed and ready - only the cluster itself goes away.

$ErrorActionPreference = "Stop"
$PSNativeCommandUseErrorActionPreference = $false

$CLUSTER_NAME = "react-forge-cluster"
$REGION       = "ap-southeast-1"

Write-Host "==> Checking current cluster status..." -ForegroundColor Cyan
aws eks describe-cluster --name $CLUSTER_NAME --region $REGION --query "cluster.status" --output text 2>$null

if ($LASTEXITCODE -ne 0) {
    Write-Host "No cluster named '$CLUSTER_NAME' found - nothing to delete." -ForegroundColor Yellow
    exit 0
}

Write-Host "==> This will DELETE the cluster '$CLUSTER_NAME' and all its nodes/networking." -ForegroundColor Yellow
$confirm = Read-Host "Type 'yes' to confirm"
if ($confirm -ne "yes") {
    Write-Host "Aborted." -ForegroundColor Red
    exit 0
}

Write-Host "==> Deleting EKS cluster (this takes 10-15 minutes)..." -ForegroundColor Cyan
eksctl delete cluster --name $CLUSTER_NAME --region $REGION

Write-Host "==> Verifying no leftover Load Balancers are still billing..." -ForegroundColor Cyan
aws elbv2 describe-load-balancers --region $REGION --query "LoadBalancers[].LoadBalancerName" --output table

Write-Host "==> Verifying no leftover NAT Gateways are still billing..." -ForegroundColor Cyan
aws ec2 describe-nat-gateways --region $REGION --filter "Name=state,Values=available" --query "NatGateways[].NatGatewayId" --output table

Write-Host ""
Write-Host "Done. Cluster deleted. Control plane, node, and NAT Gateway charges have stopped." -ForegroundColor Green
Write-Host "If the tables above still show entries, they weren't cleaned up automatically - investigate before assuming you're not being billed." -ForegroundColor Yellow
Write-Host "Your S3 site (www.react-forge.me) and ECR images are untouched and still live." -ForegroundColor Green