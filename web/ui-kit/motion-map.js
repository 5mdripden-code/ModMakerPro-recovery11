/* motion-map.json as a script (1.9.2), so that motion.js need not stop the page to fetch it. The numbers live in motion-map.json:
   change them there and copy the file in here (tests/test_192_speed_first_effects.py compares the two). */
window.MM_MOTION={
  "version": 1,
  "formula": "v = D * k / (1 - exp(-k * T)); speedMin = v * ratio.min; speedMax = v * ratio.max",
  "ratio": { "min": 0.714, "max": 1.286 },
  "clampMps": [0.2, 15],
  "riskyAboveMps": 12,
  "groups": {
    "sparks": {
      "flag": "--spark-throw",
      "kfp": "ptxEmitterRule:m_speedScalarKFP",
      "rule": "sp_sparks",
      "k": 2.5,
      "kFrom": "sparkDrag",
      "T": 1.0,
      "rangeM": [0.3, 4.0],
      "defaultM": 2.5,
      "step": 0.1,
      "speedAlias": { "flag": "--spark-speed", "metresPerUnit": 2.5 },
      "snap": { "D": 2.5, "drag": 1.0, "min": 5.0, "max": 9.0, "omitRewrite": true }
    },
    "pictures": {
      "flag": "--extra-sprite-throw",
      "kfp": "ptxEmitterRule:m_speedScalarKFP",
      "k": 1.712,
      "defaultT": 1.75,
      "TFrom": "extraSpriteLifeMean",
      "rangeM": [0.2, 4.0],
      "defaultM": 1.0,
      "step": 0.1,
      "legacyFlag": "--extra-sprite-legacy-speed"
    }
  }
};
