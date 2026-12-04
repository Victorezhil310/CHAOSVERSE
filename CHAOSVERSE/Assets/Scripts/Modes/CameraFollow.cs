using UnityEngine;

namespace Chaosverse.Modes
{
    /// <summary>
    /// Smooth third-person camera follow with collision avoidance.
    /// </summary>
    public class CameraFollow : MonoBehaviour
    {
        public Transform Target;
        public Vector3 Offset = new Vector3(0, 6f, -8f);
        public float FollowSpeed = 8f;
        public float RotationSpeed = 4f;
        public float CollisionRadius = 0.4f;

        private Vector3 _currentOffset;

        private void LateUpdate()
        {
            if (Target == null) return;

            Vector3 desiredPos = Target.position + Offset;
            // Camera collision
            if (Physics.SphereCast(Target.position + Vector3.up * 0.5f, CollisionRadius,
                Offset.normalized, out RaycastHit hit, Offset.magnitude, ~0, QueryTriggerInteraction.Ignore))
            {
                desiredPos = hit.point + hit.normal * CollisionRadius;
            }

            transform.position = Vector3.Lerp(transform.position, desiredPos, FollowSpeed * Time.deltaTime);

            Quaternion targetRot = Quaternion.LookRotation(Target.position - transform.position);
            transform.rotation = Quaternion.Slerp(transform.rotation, targetRot, RotationSpeed * Time.deltaTime);
        }
    }
}
