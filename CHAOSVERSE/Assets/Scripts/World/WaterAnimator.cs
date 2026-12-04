using UnityEngine;

namespace Chaosverse.World
{
    /// <summary>
    /// Simple animated water with vertex displacement for a stylized look.
    /// </summary>
    public class WaterAnimator : MonoBehaviour
    {
        public float WaveSpeed = 1.2f;
        public float WaveHeight = 0.25f;
        private Vector3[] _baseVertices;
        private Mesh _mesh;

        private void Start()
        {
            var mf = GetComponent<MeshFilter>();
            if (mf != null)
            {
                _mesh = mf.mesh;
                _baseVertices = _mesh.vertices;
            }
        }

        private void Update()
        {
            if (_mesh == null || _baseVertices == null) return;
            var verts = new Vector3[_baseVertices.Length];
            float t = Time.time * WaveSpeed;
            for (int i = 0; i < _baseVertices.Length; i++)
            {
                var v = _baseVertices[i];
                v.y += Mathf.Sin(v.x * 0.5f + t) * WaveHeight
                     + Mathf.Cos(v.z * 0.3f + t * 1.3f) * WaveHeight * 0.5f;
                verts[i] = v;
            }
            _mesh.vertices = verts;
            _mesh.RecalculateNormals();
        }
    }
}
