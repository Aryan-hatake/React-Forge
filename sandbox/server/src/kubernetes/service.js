import { k8sApi } from "./config.js";

export  async function createService(sandboxId) {
    const serviceManifest = {
        metadata: {
            name:  `sandbox-service-${sandboxId}`,
            labels:{
                app: 'sandbox-pod',
                sandboxId: sandboxId
            }
        },
        spec:{
            selector: {
                app: 'sandbox-pod',
                sandboxId: sandboxId
            },
            ports: [
                {
                    name: "http",
                    port: 80,
                    targetPort: 5173,
                    protocol: "TCP"
                },
                {
                    name: "agent-http",
                    port: 3000,
                    targetPort: 3000,
                    protocol: "TCP"
                },
                 {
                    name: "sync-http",
                    port: 8080,
                    targetPort: 8080,
                    protocol: "TCP"
                }
            ],
            type: "ClusterIP"
        }
    }

    const response = await k8sApi.createNamespacedService({
        namespace: 'default',
        body: serviceManifest
    })

    return response.body;

}
export async function deleteService(sandboxId){
    await k8sApi.deleteNamespacedService({
        name: `sandbox-service-${sandboxId}`,
        namespace: "default"
    })
}