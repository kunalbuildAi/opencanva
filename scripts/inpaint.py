"""
Pixza Smart Inpaint & Object Eraser (OpenCV Python Engine)

Seamlessly removes brushed text, objects, logos, and watermarks using OpenCV
high-performance inpainting (Telea & Navier-Stokes algorithms).

Supports:
1. CLI file mode: python inpaint.py -i input.png -m mask.png -o result.png
2. JSON STDIN mode (for Node.js / API integration): python inpaint.py --stdin
"""

import argparse
import base64
import io
import json
import sys
import numpy as np
from PIL import Image

try:
    import cv2
except ImportError:
    print(json.dumps({"success": False, "error": "opencv-python is required. Install via: pip install opencv-python"}))
    sys.exit(1)


def load_image(source: str) -> np.ndarray:
    """Load image from file path or base64 data URL."""
    if source.startswith("data:image"):
        _, encoded = source.split(",", 1)
        data = base64.b64decode(encoded)
        pil_img = Image.open(io.BytesIO(data)).convert("RGB")
        return cv2.cvtColor(np.array(pil_img), cv2.COLOR_RGB2BGR)
    else:
        img = cv2.imread(source)
        if img is None:
            raise FileNotFoundError(f"Could not load image from {source}")
        return img


def load_mask(source: str, target_shape: tuple) -> np.ndarray:
    """Load mask and binarize to single-channel 8-bit image."""
    h, w = target_shape[:2]
    if source.startswith("data:image"):
        _, encoded = source.split(",", 1)
        data = base64.b64decode(encoded)
        pil_img = Image.open(io.BytesIO(data))
        if pil_img.mode in ("RGBA", "LA"):
            arr = np.array(pil_img)
            if arr.shape[2] == 4:
                mask = ((arr[:, :, 3] > 30) & ((arr[:, :, 0] > 100) | (arr[:, :, 1] > 100) | (arr[:, :, 2] > 100))).astype(np.uint8) * 255
            else:
                mask = (arr[:, :, 1] > 30).astype(np.uint8) * 255
        else:
            gray = cv2.cvtColor(np.array(pil_img.convert("RGB")), cv2.COLOR_RGB2GRAY)
            _, mask = cv2.threshold(gray, 100, 255, cv2.THRESH_BINARY)
    else:
        mask = cv2.imread(source, cv2.IMREAD_GRAYSCALE)
        if mask is None:
            raise FileNotFoundError(f"Could not load mask from {source}")
        _, mask = cv2.threshold(mask, 100, 255, cv2.THRESH_BINARY)

    if mask.shape[:2] != (h, w):
        mask = cv2.resize(mask, (w, h), interpolation=cv2.INTER_NEAREST)

    return mask


def erase_object(image: np.ndarray, mask: np.ndarray, radius: int = 5, method: str = "telea") -> np.ndarray:
    """Perform seamless content-aware inpaint / object removal."""
    flag = cv2.INPAINT_NS if method.lower() == "ns" else cv2.INPAINT_TELEA

    # Dilate mask slightly (1-2px) to ensure no border edge artifacts remain
    kernel = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (3, 3))
    dilated_mask = cv2.dilate(mask, kernel, iterations=1)

    result = cv2.inpaint(image, dilated_mask, inpaintRadius=radius, flags=flag)
    return result


def process_stdin():
    """Read JSON payload from STDIN and write JSON result to STDOUT."""
    try:
        raw_input = sys.stdin.read()
        if not raw_input.strip():
            print(json.dumps({"success": False, "error": "Empty input"}))
            return

        payload = json.loads(raw_input)
        image_src = payload.get("image") or payload.get("image_url")
        mask_src = payload.get("mask") or payload.get("mask_url")
        radius = int(payload.get("radius", 5))
        method = payload.get("method", "telea")

        if not image_src or not mask_src:
            print(json.dumps({"success": False, "error": "Both 'image' and 'mask' are required"}))
            return

        img = load_image(image_src)
        mask = load_mask(mask_src, img.shape)
        result = erase_object(img, mask, radius=radius, method=method)

        _, buffer = cv2.imencode(".png", result)
        b64 = base64.b64encode(buffer).decode("utf-8")
        data_url = f"data:image/png;base64,{b64}"

        print(json.dumps({"success": True, "url": data_url}))
    except Exception as e:
        print(json.dumps({"success": False, "error": str(e)}))


def main():
    if "--stdin" in sys.argv:
        process_stdin()
        return

    parser = argparse.ArgumentParser(description="Pixza OpenCV Object Eraser & Inpainter")
    parser.add_argument("--image", "-i", help="Path to input image or base64 data URL")
    parser.add_argument("--mask", "-m", help="Path to mask image or base64 data URL")
    parser.add_argument("--output", "-o", default="inpainted_result.png", help="Path to save output image")
    parser.add_argument("--radius", "-r", type=int, default=5, help="Inpainting neighborhood radius (default: 5)")
    parser.add_argument("--method", choices=["telea", "ns"], default="telea", help="Algorithm: telea (Fast Marching) or ns (Navier-Stokes)")
    parser.add_argument("--base64", action="store_true", help="Print base64 PNG data URL to stdout instead of saving file")
    parser.add_argument("--stdin", action="store_true", help="Read JSON from STDIN")

    args = parser.parse_args()

    if not args.image or not args.mask:
        parser.print_help()
        sys.exit(1)

    img = load_image(args.image)
    mask = load_mask(args.mask, img.shape)
    result = erase_object(img, mask, radius=args.radius, method=args.method)

    if args.base64:
        _, buffer = cv2.imencode(".png", result)
        b64 = base64.b64encode(buffer).decode("utf-8")
        print(f"data:image/png;base64,{b64}")
    else:
        cv2.imwrite(args.output, result)
        print(f"Successfully erased object! Result saved to: {args.output}")


if __name__ == "__main__":
    main()
