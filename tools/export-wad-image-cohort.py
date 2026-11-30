"""Rebuild the WAD-Div teaching cohort from the NIH sample PNGs and RadImageNet weights."""

import argparse
import hashlib
import json
from pathlib import Path

import numpy as np
from PIL import Image
import torch
from torchvision.models import resnet50


FILES = (
    '00000013_005.png', '00000017_001.png', '00000030_001.png', '00000032_001.png',
    '00000040_003.png', '00000042_002.png', '00000057_001.png', '00000061_002.png',
    '00000079_000.png', '00000080_005.png', '00000083_000.png', '00000084_000.png',
)
NIH = 'https://nihcc.app.box.com/v/ChestXray-NIHCC'
SAMPLE = 'https://www.kaggle.com/datasets/nih-chest-xrays/sample'
TERMS = 'https://docs.cloud.google.com/healthcare-api/docs/resources/public-datasets/nih-chest#license_and_attribution'
PAPER = 'https://openaccess.thecvf.com/content_cvpr_2017/html/Wang_ChestX-ray8_Hospital-Scale_Chest_CVPR_2017_paper.html'
WEIGHTS = 'https://huggingface.co/Lab-Rasool/RadImageNet/resolve/14460ee4c1276f6925611a63aa9a54a05d39eae0/ResNet50.pt'
DIGEST = '08629f7e7bd3e29b8ee9522ca3f65ce4d010a7ddf74f0ea3c7e3f3d0bbab0734'


def sha256(path):
    with path.open('rb') as handle:
        return hashlib.file_digest(handle, 'sha256').hexdigest()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('originals', type=Path, help='directory containing the twelve original NIH PNGs')
    parser.add_argument('weights', type=Path, help='RadImageNet ResNet50.pt from the release in image-sources.json')
    parser.add_argument('--output', type=Path, default=Path(__file__).resolve().parents[1] / 'projects/wad-div/assets')
    args = parser.parse_args()
    if sha256(args.weights) != DIGEST:
        parser.error('The weights do not match the documented RadImageNet checkpoint.')
    args.output.mkdir(parents=True, exist_ok=True)
    torch.set_num_threads(2)
    encoder = torch.nn.Sequential(*list(resnet50(weights=None).children())[:-1])
    weights = torch.load(args.weights, map_location='cpu', weights_only=True)
    encoder.load_state_dict({key.removeprefix('backbone.'): value for key, value in weights.items()})
    encoder.eval()
    images = []
    receipts = []
    for index, name in enumerate(FILES, start=1):
        source = args.originals / name
        image_id = f'radiograph-{index:02d}'
        thumbnail = args.output / f'{image_id}.webp'
        with Image.open(source) as original:
            gray = original.convert('L')
        gray.resize((512, 512), Image.Resampling.LANCZOS).save(thumbnail, quality=90, method=6)
        resized = np.asarray(gray.resize((224, 224), Image.Resampling.BILINEAR), dtype=np.float32)
        channels = torch.from_numpy(resized / 127.5 - 1).expand(1, 3, -1, -1)
        with torch.inference_mode():
            vector = encoder(channels).flatten().tolist()
        images.append({
            'id': image_id, 'label': f'Radiograph {index:02d}', 'src': f'assets/{thumbnail.name}',
            'features': [float(f'{value:.8g}') for value in vector],
        })
        receipts.append({'id': image_id, 'original': name, 'originalSha256': sha256(source), 'thumbnailSha256': sha256(thumbnail)})

    feature_url = 'https://doi.org/10.1148/ryai.210315'
    cohort = {
        'images': images,
        'featureLabel': 'RadImageNet ResNet-50',
        'description': 'Each chest radiograph is represented by 2,048 pooled RadImageNet features. Distances are Euclidean.',
        'sourceLabel': 'NIH Clinical Center ChestX-ray14', 'sourceUrl': NIH, 'citationUrl': PAPER,
        'licenseLabel': 'NIH image use and attribution', 'licenseUrl': TERMS,
        'featureUrl': feature_url, 'provenanceUrl': 'assets/image-sources.json',
    }
    (args.output / 'image-cohort.js').write_text('window.wadImageCohort=' + json.dumps(cohort, separators=(',', ':')) + ';\n')
    provenance = {
        'use': 'Local teaching example for the WAD-Div companion page. These twelve public radiographs form a separate demonstration cohort.',
        'source': 'NIH Clinical Center, ChestX-ray14', 'sourceUrl': NIH, 'sampleRelease': SAMPLE,
        'citation': 'Wang X, Peng Y, Lu L, Lu Z, Bagheri M, Summers R. ChestX-ray8. CVPR 2017.',
        'citationUrl': PAPER, 'imageUseAndAttribution': TERMS,
        'selection': 'First available image for each of the first twelve distinct patient identifiers in the file-name-sorted NIH sample release.',
        'thumbnails': 'Full grayscale field resized to 512 × 512 with Lanczos. WebP quality 90.',
        'encoder': 'RadImageNet ResNet-50', 'encoderPaper': feature_url,
        'encoderImplementation': 'https://github.com/BMEII-AI/RadImageNet/blob/main/pytorch_example.ipynb',
        'weightsUrl': WEIGHTS, 'weightsSha256': DIGEST,
        'preprocessing': 'Original PNG converted to grayscale, resized to 224 × 224 with Pillow bilinear resampling, scaled to [−1, 1] and replicated across three channels.',
        'features': 'The 2,048 global-average-pooled backbone activations before the classifier, saved to eight significant digits. Distances are Euclidean on these vectors.',
        'files': receipts,
    }
    (args.output / 'image-sources.json').write_text(json.dumps(provenance, ensure_ascii=False, indent=2) + '\n')


if __name__ == '__main__':
    main()
