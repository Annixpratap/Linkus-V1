"""Compute text similarity on stdin without logging or retaining practice text."""
import json
import sys
from pathlib import Path

LOCAL = Path(__file__).resolve().parents[1] / ".local"
sys.path.insert(0, str(LOCAL / "media-python"))
sys.path.insert(0, str(LOCAL / "practice-python"))
import numpy as np
import onnxruntime as ort
from tokenizers import Tokenizer


class Similarity:
    def __init__(self):
        folder = LOCAL / "practice-model"
        self.tokenizer = Tokenizer.from_file(str(folder / "tokenizer.json"))
        self.tokenizer.enable_padding()
        self.tokenizer.enable_truncation(max_length=256)
        options = ort.SessionOptions()
        options.intra_op_num_threads = 2
        options.inter_op_num_threads = 1
        options.log_severity_level = 3
        self.model = ort.InferenceSession(str(folder / "model_quint8_avx2.onnx"), options,
                                          providers=["CPUExecutionProvider"])

    def compare(self, answer, prompts):
        if not isinstance(answer, str) or not 1 <= len(answer) <= 2400 or len(prompts) != 3:
            raise ValueError("Invalid input")
        if not all(isinstance(p, str) and 1 <= len(p) <= 500 for p in prompts):
            raise ValueError("Invalid prompt")
        # Cover the full answer in bounded windows, including the final turn.
        chunks, ranges = [], []
        for turn in answer.split("\n\n", 2):
            if not turn.strip():
                raise ValueError("Empty turn")
            first = len(chunks)
            chunks.extend(turn[i:i + 400] for i in range(0, len(turn), 400))
            ranges.append((first, len(chunks)))
        encoded = self.tokenizer.encode_batch(prompts + chunks)
        mask = np.array([t.attention_mask for t in encoded], dtype=np.int64)
        inputs = {"input_ids": np.array([t.ids for t in encoded], dtype=np.int64),
                  "attention_mask": mask, "token_type_ids": np.zeros_like(mask)}
        output = self.model.run(None, {i.name: inputs[i.name] for i in self.model.get_inputs()})[0]
        pooled = (output * mask[:, :, None]).sum(axis=1) / mask.sum(axis=1, keepdims=True)
        normalized = pooled / np.maximum(np.linalg.norm(pooled, axis=1, keepdims=True), 1e-9)
        matches = (normalized[:3] @ normalized[3:].T).clip(-1, 1).round(5)
        return [matches[:, first:last].max(axis=1).tolist() for first, last in ranges]


if __name__ == "__main__":
    body = json.loads(sys.stdin.buffer.read(16385))
    print(json.dumps(Similarity().compare(body["answer"], body["prompts"]), allow_nan=False))
