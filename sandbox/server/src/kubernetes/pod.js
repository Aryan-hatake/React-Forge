import { k8sApi } from "./config.js";

export async function createPod(sandboxId) {
  const podManifest = {
    metadata: {
      name: `sandbox-pod-${sandboxId}`,
      labels: {
        app: "sandbox",
        sandboxId: sandboxId,
      },
    },
    spec: {
      containers: [
        {
          image: "template",
          imagePullPolicy: "IfNotPresent",
          name: "sandbox-container",
          ports: [
            {
              containerPort: 5173,
              name: "http",
            },
          ],
          resources: {
            limits: { cpu: "500m", memory: "1Gi" },
            requests: { cpu: "250m", memory: "500Mi" },
          },
        },
        {
          image: "agent",
          imagePullPolicy: "IfNotPresent",
          name: "agent-container",
          ports: [
            {
              containerPort: 3000,
              name: "agent-http",
            },
          ],
          resources: {
            limits: { cpu: "500m", memory: "1Gi" },
            requests: { cpu: "300m", memory: "500Mi" },
          },
        },
      ],
    },
  };

  const response = await k8sApi.createNamespacedPod({
    namespace: "default",
    body: podManifest
  })
}
