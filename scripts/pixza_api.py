"""
Pixza Python SDK & Automation Toolkit

Perform AI Image Generation, OpenCV Inpainting / Object Removal, and Vision Analysis
directly from Python.

Usage examples:
    # 1. Erase an object from an image using OpenCV inpaint
    python pixza_api.py erase --image photo.jpg --mask mask.png --output clean.png

    # 2. Generate an image via Pixza API
    python pixza_api.py generate --prompt "Cyberpunk city in rain, neon reflections, 8k"

    # 3. Analyze an image and generate prompt tags
    python pixza_api.py analyze --image photo.jpg
"""

import argparse
import base64
import json
import os
import sys
import requests

try:
    import cv2
    import numpy as np
    from PIL import Image
    HAS_CV2 = True
except ImportError:
    HAS_CV2 = False

PIXZA_API_URL = os.environ.get("PIXZA_API_URL", "http://localhost:8787")


def erase_object(image_path: str, mask_path: str, output_path: str = "erased_output.png", radius: int = 5, method: str = "telea"):
    """Erase brushed part / object using local OpenCV inpainting."""
    if not HAS_CV2:
        print("Error: opencv-python, numpy, and pillow are required. Run: pip install opencv-python pillow numpy", file=sys.stderr)
        sys.exit(1)

    img = cv2.imread(image_path)
    if img is None:
        raise FileNotFoundError(f"Could not load image: {image_path}")

    mask = cv2.imread(mask_path, cv2.IMREAD_GRAYSCALE)
    if mask is None:
        raise FileNotFoundError(f"Could not load mask: {mask_path}")

    # Ensure mask dimensions match
    h, w = img.shape[:2]
    if mask.shape[:2] != (h, w):
        mask = cv2.resize(mask, (w, h), interpolation=cv2.INTER_NEAREST)

    # Threshold mask
    _, binarized = cv2.threshold(mask, 100, 255, cv2.THRESH_BINARY)

    # Dilate mask 1px to cover seam
    kernel = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (3, 3))
    dilated = cv2.dilate(binarized, kernel, iterations=1)

    flag = cv2.INPAINT_NS if method.lower() == "ns" else cv2.INPAINT_TELEA
    result = cv2.inpaint(img, dilated, inpaintRadius=radius, flags=flag)

    cv2.imwrite(output_path, result)
    print(f"[Pixza OpenCV] Object erased successfully! Saved to: {output_path}")
    return output_path


def generate_image(prompt: str, model: str = "z-image-turbo", size: str = "1024x1024", output_path: str = "generated.png"):
    """Generate image via Pixza OpenAI-compatible API."""
    url = f"{PIXZA_API_URL}/v1/images/generations"
    payload = {
        "model": model,
        "prompt": prompt,
        "size": size,
        "n": 1,
        "response_format": "url",
    }
    print(f"[Pixza API] Requesting generation with model '{model}'...")
    res = requests.post(url, json=payload, timeout=90)
    if not res.ok:
        print(f"[Pixza API] Error ({res.status_code}): {res.text}", file=sys.stderr)
        sys.exit(1)

    data = res.json()
    image_url = data["data"][0]["url"]

    if image_url.startswith("data:image"):
        _, b64 = image_url.split(",", 1)
        with open(output_path, "wb") as f:
            f.write(base64.b64decode(b64))
    else:
        r = requests.get(image_url, timeout=60)
        with open(output_path, "wb") as f:
            f.write(r.content)

    print(f"[Pixza API] Generated image saved to: {output_path}")
    return output_path


def analyze_image(image_path: str):
    """Analyze image and extract descriptive tags."""
    url = f"{PIXZA_API_URL}/v1/images/analyze"
    with open(image_path, "rb") as f:
        b64 = base64.b64encode(f.read()).decode("utf-8")
    data_url = f"data:image/jpeg;base64,{b64}"

    res = requests.post(url, json={"image": data_url}, timeout=60)
    if not res.ok:
        print(f"[Pixza API] Analysis error: {res.text}", file=sys.stderr)
        sys.exit(1)

    print("[Pixza Vision Analysis]:")
    print(json.dumps(res.json(), indent=2))


def main():
    parser = argparse.ArgumentParser(description="Pixza Python Command Line Toolkit")
    subparsers = parser.add_subparsers(dest="command", required=True)

    # Erase / Inpaint
    erase_p = subparsers.add_parser("erase", help="Erase brushed object from image using OpenCV")
    erase_p.add_argument("--image", "-i", required=True, help="Input image path")
    erase_p.add_argument("--mask", "-m", required=True, help="Mask image path")
    erase_p.add_argument("--output", "-o", default="erased_result.png", help="Output path")
    erase_p.add_argument("--radius", "-r", type=int, default=5, help="Radius (default: 5)")
    erase_p.add_argument("--method", choices=["telea", "ns"], default="telea", help="telea or ns")

    # Generate
    gen_p = subparsers.add_parser("generate", help="Generate image using Pixza API")
    gen_p.add_argument("--prompt", "-p", required=True, help="Text prompt")
    gen_p.add_argument("--model", default="z-image-turbo", help="Model name")
    gen_p.add_argument("--size", default="1024x1024", help="Size (e.g. 1024x1024)")
    gen_p.add_argument("--output", "-o", default="generated.png", help="Output path")

    # Analyze
    ana_p = subparsers.add_parser("analyze", help="Analyze image to extract prompt/style tags")
    ana_p.add_argument("--image", "-i", required=True, help="Image path")

    args = parser.parse_args()

    if args.command == "erase":
        erase_object(args.image, args.mask, args.output, args.radius, args.method)
    elif args.command == "generate":
        generate_image(args.prompt, args.model, args.size, args.output)
    elif args.command == "analyze":
        analyze_image(args.image)


if __name__ == "__main__":
    main()

