using System.Collections.Generic;
using UnityEngine;

namespace Chaosverse.World
{
    /// <summary>
    /// Procedurally generates the CHAOS ISLAND terrain, biomes, decorations,
    /// water, vegetation, and spawn points. Uses height sampling + biome mapping.
    /// Does NOT require external art assets — everything is built from primitives
    /// and procedural materials so the scene is runnable out of the box.
    /// </summary>
    public class IslandGenerator : MonoBehaviour
    {
        [Header("Island Dimensions")]
        public int Size = 200;
        public int HeightMapResolution = 129;
        public float MaxHeight = 30f;
        public float WaterLevel = 2f;

        [Header("Biomes")]
        public BiomeDefinition[] Biomes;

        [Header("Decoration")]
        public int TreeCount = 120;
        public int RockCount = 80;
        public int BushCount = 150;
        public int CoinCount = 60;
        public int GemCount = 20;
        public int PowerUpCount = 8;
        public int SecretAreaCount = 4;

        [Header("Spawn")]
        public int SafeRadius = 15;

        private Terrain _terrain;
        private float[,] _heightMap;
        private readonly List<Vector3> _spawnPoints = new List<Vector3>();
        private readonly List<Vector3> _resourcePoints = new List<Vector3>();

        public Terrain GeneratedTerrain => _terrain;
        public IReadOnlyList<Vector3> SpawnPoints => _spawnPoints;

        public void Generate()
        {
            BuildTerrain();
            PlaceWater();
            PlaceDecorations();
            PlaceResources();
            ComputeSpawnPoints();
        }

        private void BuildTerrain()
        {
            var terrainData = new TerrainData
            {
                heightmapResolution = HeightMapResolution,
                size = new Vector3(Size, MaxHeight, Size),
                alphamapResolution = 256,
                baseMapResolution = 512
            };

            _heightMap = new float[HeightMapResolution, HeightMapResolution];
            float center = HeightMapResolution / 2f;
            for (int y = 0; y < HeightMapResolution; y++)
            {
                for (int x = 0; x < HeightMapResolution; x++)
                {
                    float dx = (x - center) / center;
                    float dy = (y - center) / center;
                    float dist = Mathf.Sqrt(dx * dx + dy * dy);
                    // Island falloff so edges drop into water
                    float falloff = Mathf.Clamp01(1f - dist * 1.1f);
                    float noise = Mathf.PerlinNoise(x * 0.08f, y * 0.08f) * 0.5f
                                + Mathf.PerlinNoise(x * 0.03f, y * 0.03f) * 0.5f;
                    _heightMap[y, x] = falloff * noise;
                }
            }
            terrainData.SetHeights(0, 0, _heightMap);

            // Splat map for biome colors
            int numBiomes = Biomes != null && Biomes.Length > 0 ? Biomes.Length : 1;
            var alphas = new float[terrainData.alphamapResolution, terrainData.alphamapResolution, Mathf.Max(1, numBiomes)];
            for (int y = 0; y < terrainData.alphamapResolution; y++)
            {
                for (int x = 0; x < terrainData.alphamapResolution; x++)
                {
                    float h = terrainData.GetHeight(y, x) / MaxHeight;
                    int biomeIdx = GetBiomeIndex(h);
                    for (int b = 0; b < numBiomes; b++)
                        alphas[y, x, b] = b == biomeIdx ? 1f : 0f;
                }
            }
            terrainData.SetAlphamaps(0, 0, alphas);

            var go = new GameObject("IslandTerrain");
            go.transform.position = Vector3.zero;
            _terrain = go.AddComponent<Terrain>();
            _terrain.terrainData = terrainData;
            var collider = go.AddComponent<TerrainCollider>();
            collider.terrainData = terrainData;
        }

        private int GetBiomeIndex(float height01)
        {
            if (Biomes == null || Biomes.Length == 0) return 0;
            for (int i = 0; i < Biomes.Length; i++)
            {
                if (height01 <= Biomes[i].MaxHeight) return i;
            }
            return Biomes.Length - 1;
        }

        private void PlaceWater()
        {
            var water = GameObject.CreatePrimitive(PrimitiveType.Plane);
            water.name = "Water";
            water.transform.position = new Vector3(Size / 2f, WaterLevel, Size / 2f);
            water.transform.localScale = new Vector3(Size / 5f, 1f, Size / 5f);
            var mat = new Material(Shader.Find("Standard"))
            {
                color = new Color(0.2f, 0.5f, 0.9f, 0.7f)
            };
            mat.SetFloat("_Mode", 3); // Fade mode
            mat.SetInt("_SrcBlend", (int)UnityEngine.Rendering.BlendMode.SrcAlpha);
            mat.SetInt("_DstBlend", (int)UnityEngine.Rendering.BlendMode.OneMinusSrcAlpha);
            mat.SetInt("_ZWrite", 0);
            mat.DisableKeyword("_ALPHATEST_ON");
            mat.EnableKeyword("_ALPHABLEND_ON");
            mat.DisableKeyword("_ALPHAPREMULTIPLY_ON");
            mat.renderQueue = 3000;
            water.GetComponent<MeshRenderer>().material = mat;
            var anim = water.AddComponent<WaterAnimator>();
        }

        private void PlaceDecorations()
        {
            for (int i = 0; i < TreeCount; i++) PlaceTree();
            for (int i = 0; i < RockCount; i++) PlaceRock();
            for (int i = 0; i < BushCount; i++) PlaceBush();
        }

        private Vector3 GetRandomGroundPoint(float minHeightOffset = 1f)
        {
            for (int attempt = 0; attempt < 20; attempt++)
            {
                float x = Random.Range(10, Size - 10);
                float z = Random.Range(10, Size - 10);
                float y = _terrain.SampleHeight(new Vector3(x, 0, z));
                if (y > WaterLevel + minHeightOffset)
                    return new Vector3(x, y, z);
            }
            return new Vector3(Size / 2f, MaxHeight / 2f, Size / 2f);
        }

        private void PlaceTree()
        {
            var pos = GetRandomGroundPoint();
            var trunk = GameObject.CreatePrimitive(PrimitiveType.Cylinder);
            trunk.name = "TreeTrunk";
            trunk.transform.position = pos + new Vector3(0, 1f, 0);
            trunk.transform.localScale = new Vector3(0.4f, 2f, 0.4f);
            trunk.GetComponent<MeshRenderer>().material.color = new Color(0.45f, 0.3f, 0.15f);

            var leaves = GameObject.CreatePrimitive(PrimitiveType.Sphere);
            leaves.name = "TreeLeaves";
            leaves.transform.position = pos + new Vector3(0, 3.5f, 0);
            leaves.transform.localScale = new Vector3(2.2f, 2.2f, 2.2f);
            leaves.GetComponent<MeshRenderer>().material.color = new Color(0.2f, 0.6f, 0.25f);
        }

        private void PlaceRock()
        {
            var pos = GetRandomGroundPoint();
            var rock = GameObject.CreatePrimitive(PrimitiveType.Dodecahedron);
            rock.name = "Rock";
            rock.transform.position = pos + new Vector3(0, 0.5f, 0);
            float s = Random.Range(0.8f, 2.2f);
            rock.transform.localScale = new Vector3(s, s * 0.7f, s);
            rock.GetComponent<MeshRenderer>().material.color = new Color(0.5f, 0.5f, 0.55f);
        }

        private void PlaceBush()
        {
            var pos = GetRandomGroundPoint();
            var bush = GameObject.CreatePrimitive(PrimitiveType.Sphere);
            bush.name = "Bush";
            bush.transform.position = pos + new Vector3(0, 0.5f, 0);
            float s = Random.Range(0.8f, 1.6f);
            bush.transform.localScale = new Vector3(s, s * 0.8f, s);
            bush.GetComponent<MeshRenderer>().material.color = new Color(0.25f, 0.55f, 0.2f);
        }

        private void PlaceResources()
        {
            for (int i = 0; i < CoinCount; i++)
            {
                var pos = GetRandomGroundPoint();
                _resourcePoints.Add(pos + new Vector3(0, 1f, 0));
            }
        }

        private void ComputeSpawnPoints()
        {
            _spawnPoints.Clear();
            Vector3 center = new Vector3(Size / 2f, 0, Size / 2f);
            int count = 20;
            for (int i = 0; i < count; i++)
            {
                float angle = (i / (float)count) * Mathf.PI * 2f;
                float radius = SafeRadius;
                Vector3 pos = center + new Vector3(Mathf.Cos(angle) * radius, 0, Mathf.Sin(angle) * radius);
                pos.y = _terrain.SampleHeight(pos) + 2f;
                _spawnPoints.Add(pos);
            }
        }
    }

    [System.Serializable]
    public class BiomeDefinition
    {
        public string Name;
        [Range(0, 1)] public float MaxHeight;
        public Color GroundColor;
    }
}
