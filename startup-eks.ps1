# startup-eks.ps1
# Run this when you're ready to work again.
# Recreates the EKS cluster, reinstalls cert-manager, re-issues your
# wildcard cert, and redeploys all services via Skaffold.
#
# Expect this to take ~15-20 minutes total, mostly waiting on:
#   - eksctl cluster creation (~12-15 min)
#   - cert-manager pods becoming ready (~1-2 min)
#   - Let's Encrypt DNS-01 validation for the wildcard cert (~1-3 min)

$ErrorActionPreference = "Stop"

$CLUSTER_NAME = "<YOUR_CLUSTER_NAME>"        # <-- fill in your actual cluster name
$REGION       = "ap-southeast-1"
$NODE_TYPE    = "<YOUR_NODE_INSTANCE_TYPE>"  # <-- e.g. t3.medium
$NODE_COUNT   = "<YOUR_NODE_COUNT>"          # <-- e.g. 2

Write-Host "==> Creating EKS cluster '$CLUSTER_NAME'..." -ForegroundColor Cyan

# TODO: Replace this with your exact original `eksctl create cluster` command
# or `eksctl create cluster -f cluster-config.yaml` if you used a config file.
eksctl create cluster `
  --name $CLUSTER_NAME `
  --region $REGION `
  --nodegroup-name standard-workers `
  --node-type $NODE_TYPE `
  --nodes $NODE_COUNT `
  --managed

Write-Host "==> Updating kubeconfig..." -ForegroundColor Cyan
aws eks update-kubeconfig --name $CLUSTER_NAME --region $REGION

Write-Host "==> Installing nginx ingress controller..." -ForegroundColor Cyan
kubectl apply -f https://raw.githubusercontent.com/kubernetes/ingress-nginx/main/deploy/static/provider/aws/deploy.yaml
Write-Host "Waiting for ingress controller pods to be ready..." -ForegroundColor Cyan
kubectl wait --namespace ingress-nginx `
  --for=condition=ready pod `
  --selector=app.kubernetes.io/component=controller `
  --timeout=180s

Write-Host "==> Installing cert-manager..." -ForegroundColor Cyan
kubectl apply -f https://github.com/cert-manager/cert-manager/releases/latest/download/cert-manager.yaml
Write-Host "Waiting for cert-manager pods to be ready..." -ForegroundColor Cyan
kubectl wait --namespace cert-manager `
  --for=condition=ready pod `
  --selector=app.kubernetes.io/instance=cert-manager `
  --timeout=180s

Write-Host "==> Recreating Cloudflare API token secret..." -ForegroundColor Cyan
# TODO: paste your real Cloudflare API token below, or better — read it from
# an environment variable so it's never hardcoded in this file:
#   $env:CF_API_TOKEN = "your-token-here"   (set this once per terminal session)
kubectl create secret generic cloudflare-api-token `
  --from-literal=api-token=$env:CF_API_TOKEN `
  -n cert-manager

Write-Host "==> Applying production ClusterIssuer..." -ForegroundColor Cyan
kubectl apply -f letsencrypt-production.yml

Write-Host "==> Requesting wildcard certificate..." -ForegroundColor Cyan
kubectl apply -f react-forge-wildcard.yml

Write-Host "==> Waiting for certificate to be issued (this can take a few minutes)..." -ForegroundColor Cyan
kubectl wait --for=condition=Ready certificate/reactforge-wildcard -n default --timeout=300s

Write-Host "==> Deploying all services via Skaffold..." -ForegroundColor Cyan
skaffold run

Write-Host "==> Applying ingress (make sure ingress.yml includes the tls: block)..." -ForegroundColor Cyan
kubectl apply -f k8s/ingress.yml

Write-Host ""
Write-Host "Done. Cluster is up and services are deployed." -ForegroundColor Green
Write-Host "Verify with:" -ForegroundColor Cyan
Write-Host "  kubectl get pods -A"
Write-Host "  kubectl get certificate reactforge-wildcard -n default"
Write-Host "  curl.exe -I https://www.react-forge.me"
