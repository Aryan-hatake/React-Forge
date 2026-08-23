import { k8sApi } from "./config.js";

export async function createPod(sandboxId, projectId) {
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
          name: "workspace-volume",
          emptyDir: {}
        }
      ],
      initContainers: [
        {
          image: "041517177400.dkr.ecr.ap-southeast-1.amazonaws.com/template",
          imagePullPolicy: "IfNotPresent",
          name: "init-container",
          command: ["sh", "-c", "cp -r /workspace/. /seed/"],
          volumeMounts: [
            {
              name: "workspace-volume",
              mountPath: "/seed"
            }
          ],

        }
      ],
      containers: [
        {
          image: "041517177400.dkr.ecr.ap-southeast-1.amazonaws.com/template",
          imagePullPolicy: "IfNotPresent",
          name: "sandbox-container",
          volumeMounts: [
            {
              name: "workspace-volume",
              mountPath: "/workspace"
            }
          ],
          ports: [
            {
              containerPort: 5173,
              name: "http",
            },
          ],
          resources: {
            limits: { cpu: "200m", memory: "200Mi" },
            requests: { cpu: "50m", memory: "100Mi" },
          },
        },
        {
          image: "041517177400.dkr.ecr.ap-southeast-1.amazonaws.com/agent",
          imagePullPolicy: "IfNotPresent",
          name: "agent-container",
          volumeMounts: [
            {
              name: "workspace-volume",
              mountPath: "/workspace"
            }
          ],
          ports: [
            {
              containerPort: 3000,
              name: "agent-http",
            },
          ],
          resources: {
            limits: { cpu: "200m", memory: "200Mi" },
            requests: { cpu: "50m", memory: "100Mi" },
          },
        },
        {
          image: "041517177400.dkr.ecr.ap-southeast-1.amazonaws.com/sync-agent",
          imagePullPolicy: "IfNotPresent",
          name: "sync-container",
          volumeMounts: [
            {
              name: "workspace-volume",
              mountPath: "/workspace"
            }
          ],
          ports: [
            {
              containerPort: 8080,
              name: "sync-http",
            },
          ],
          env: [
            {
              name: "PROJECT_ID",
              value: projectId,
            },
            {
              name: "LOCAL_DIR",
              value: "/workspace",
            },
            {
              name: "AWS_ACCESS_KEY_ID",
              valueFrom: { secretKeyRef: { name: "aws-secret", key: "AWS_ACCESS_KEY_ID" } },
            },
            {
              name: "AWS_SECRET_ACCESS_KEY",
              valueFrom: { secretKeyRef: { name: "aws-secret", key: "AWS_SECRET_ACCESS_KEY" } },
            },
            {
              name: "AWS_REGION",
              valueFrom: { secretKeyRef: { name: "aws-secret", key: "AWS_REGION" } },
            },
            {
              name: "AWS_S3_BUCKET",
              valueFrom: { secretKeyRef: { name: "aws-secret", key: "AWS_S3_BUCKET" } },
            },
          ],
          resources: {
            limits: { cpu: "200m", memory: "200Mi" },
            requests: { cpu: "50m", memory: "100Mi" },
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
export async function deletePod(sandboxId) {
  await k8sApi.deleteNamespacedPod({
    name: `sandbox-pod-${sandboxId}`,
    namespace: "default"
  })
}
