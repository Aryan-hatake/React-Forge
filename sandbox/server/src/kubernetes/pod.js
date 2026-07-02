import { k8sApi } from "./config.js";

export async function createPod(sandboxId) {
  const podManifest = {
    metadata: {
      name: `sandbox-pod-${sandboxId}`,
      labels: {
        app: "sandbox-pod",
        sandboxId: sandboxId,
      },
    },
    spec: {
      volumes: [
        {
          name:"workspace-volume",
          emptyDir:{}
        }
      ],
      initContainers:[
        {
          image:"template",
          imagePullPolicy:"IfNotPresent",
          name:"init-container",
          command:["sh","-c","cp -r /workspace/. /seed/"],
          volumeMounts:[
            {
              name:"workspace-volume",
              mountPath:"/seed"
            }
          ],
          
        }
      ],
      containers: [
        {
          image: "template",
          imagePullPolicy: "IfNotPresent",
          name: "sandbox-container",
          volumeMounts:[
            {
              name:"workspace-volume",
              mountPath:"/workspace"
            }
          ],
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
          volumeMounts:[
            {
              name:"workspace-volume",
              mountPath:"/workspace"
            }
          ],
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
