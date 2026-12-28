// src/main.ts
import { existsSync, readFileSync, renameSync, statSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

// node_modules/@resvg/resvg-wasm/index.mjs
var wasm;
var heap = new Array(128).fill(void 0);
heap.push(void 0, null, true, false);
var heap_next = heap.length;
function addHeapObject(obj) {
  if (heap_next === heap.length)
    heap.push(heap.length + 1);
  const idx = heap_next;
  heap_next = heap[idx];
  heap[idx] = obj;
  return idx;
}
function getObject(idx) {
  return heap[idx];
}
function dropObject(idx) {
  if (idx < 132)
    return;
  heap[idx] = heap_next;
  heap_next = idx;
}
function takeObject(idx) {
  const ret = getObject(idx);
  dropObject(idx);
  return ret;
}
var WASM_VECTOR_LEN = 0;
var cachedUint8Memory0 = null;
function getUint8Memory0() {
  if (cachedUint8Memory0 === null || cachedUint8Memory0.byteLength === 0) {
    cachedUint8Memory0 = new Uint8Array(wasm.memory.buffer);
  }
  return cachedUint8Memory0;
}
var cachedTextEncoder = typeof TextEncoder !== "undefined" ? new TextEncoder("utf-8") : { encode: () => {
  throw Error("TextEncoder not available");
} };
var encodeString = typeof cachedTextEncoder.encodeInto === "function" ? function(arg2, view) {
  return cachedTextEncoder.encodeInto(arg2, view);
} : function(arg2, view) {
  const buf = cachedTextEncoder.encode(arg2);
  view.set(buf);
  return {
    read: arg2.length,
    written: buf.length
  };
};
function passStringToWasm0(arg2, malloc, realloc) {
  if (realloc === void 0) {
    const buf = cachedTextEncoder.encode(arg2);
    const ptr2 = malloc(buf.length, 1) >>> 0;
    getUint8Memory0().subarray(ptr2, ptr2 + buf.length).set(buf);
    WASM_VECTOR_LEN = buf.length;
    return ptr2;
  }
  let len = arg2.length;
  let ptr = malloc(len, 1) >>> 0;
  const mem = getUint8Memory0();
  let offset = 0;
  for (; offset < len; offset++) {
    const code = arg2.charCodeAt(offset);
    if (code > 127)
      break;
    mem[ptr + offset] = code;
  }
  if (offset !== len) {
    if (offset !== 0) {
      arg2 = arg2.slice(offset);
    }
    ptr = realloc(ptr, len, len = offset + arg2.length * 3, 1) >>> 0;
    const view = getUint8Memory0().subarray(ptr + offset, ptr + len);
    const ret = encodeString(arg2, view);
    offset += ret.written;
    ptr = realloc(ptr, len, offset, 1) >>> 0;
  }
  WASM_VECTOR_LEN = offset;
  return ptr;
}
function isLikeNone(x) {
  return x === void 0 || x === null;
}
var cachedInt32Memory0 = null;
function getInt32Memory0() {
  if (cachedInt32Memory0 === null || cachedInt32Memory0.byteLength === 0) {
    cachedInt32Memory0 = new Int32Array(wasm.memory.buffer);
  }
  return cachedInt32Memory0;
}
var cachedTextDecoder = typeof TextDecoder !== "undefined" ? new TextDecoder("utf-8", { ignoreBOM: true, fatal: true }) : { decode: () => {
  throw Error("TextDecoder not available");
} };
if (typeof TextDecoder !== "undefined") {
  cachedTextDecoder.decode();
}
function getStringFromWasm0(ptr, len) {
  ptr = ptr >>> 0;
  return cachedTextDecoder.decode(getUint8Memory0().subarray(ptr, ptr + len));
}
function _assertClass(instance, klass) {
  if (!(instance instanceof klass)) {
    throw new Error(`expected instance of ${klass.name}`);
  }
  return instance.ptr;
}
function handleError(f, args) {
  try {
    return f.apply(this, args);
  } catch (e) {
    wasm.__wbindgen_exn_store(addHeapObject(e));
  }
}
var BBoxFinalization = typeof FinalizationRegistry === "undefined" ? { register: () => {
}, unregister: () => {
} } : new FinalizationRegistry((ptr) => wasm.__wbg_bbox_free(ptr >>> 0));
var BBox = class _BBox {
  static __wrap(ptr) {
    ptr = ptr >>> 0;
    const obj = Object.create(_BBox.prototype);
    obj.__wbg_ptr = ptr;
    BBoxFinalization.register(obj, obj.__wbg_ptr, obj);
    return obj;
  }
  __destroy_into_raw() {
    const ptr = this.__wbg_ptr;
    this.__wbg_ptr = 0;
    BBoxFinalization.unregister(this);
    return ptr;
  }
  free() {
    const ptr = this.__destroy_into_raw();
    wasm.__wbg_bbox_free(ptr);
  }
  /**
  * @returns {number}
  */
  get x() {
    const ret = wasm.__wbg_get_bbox_x(this.__wbg_ptr);
    return ret;
  }
  /**
  * @param {number} arg0
  */
  set x(arg0) {
    wasm.__wbg_set_bbox_x(this.__wbg_ptr, arg0);
  }
  /**
  * @returns {number}
  */
  get y() {
    const ret = wasm.__wbg_get_bbox_y(this.__wbg_ptr);
    return ret;
  }
  /**
  * @param {number} arg0
  */
  set y(arg0) {
    wasm.__wbg_set_bbox_y(this.__wbg_ptr, arg0);
  }
  /**
  * @returns {number}
  */
  get width() {
    const ret = wasm.__wbg_get_bbox_width(this.__wbg_ptr);
    return ret;
  }
  /**
  * @param {number} arg0
  */
  set width(arg0) {
    wasm.__wbg_set_bbox_width(this.__wbg_ptr, arg0);
  }
  /**
  * @returns {number}
  */
  get height() {
    const ret = wasm.__wbg_get_bbox_height(this.__wbg_ptr);
    return ret;
  }
  /**
  * @param {number} arg0
  */
  set height(arg0) {
    wasm.__wbg_set_bbox_height(this.__wbg_ptr, arg0);
  }
};
var RenderedImageFinalization = typeof FinalizationRegistry === "undefined" ? { register: () => {
}, unregister: () => {
} } : new FinalizationRegistry((ptr) => wasm.__wbg_renderedimage_free(ptr >>> 0));
var RenderedImage = class _RenderedImage {
  static __wrap(ptr) {
    ptr = ptr >>> 0;
    const obj = Object.create(_RenderedImage.prototype);
    obj.__wbg_ptr = ptr;
    RenderedImageFinalization.register(obj, obj.__wbg_ptr, obj);
    return obj;
  }
  __destroy_into_raw() {
    const ptr = this.__wbg_ptr;
    this.__wbg_ptr = 0;
    RenderedImageFinalization.unregister(this);
    return ptr;
  }
  free() {
    const ptr = this.__destroy_into_raw();
    wasm.__wbg_renderedimage_free(ptr);
  }
  /**
  * Get the PNG width
  * @returns {number}
  */
  get width() {
    const ret = wasm.renderedimage_width(this.__wbg_ptr);
    return ret >>> 0;
  }
  /**
  * Get the PNG height
  * @returns {number}
  */
  get height() {
    const ret = wasm.renderedimage_height(this.__wbg_ptr);
    return ret >>> 0;
  }
  /**
  * Write the image data to Uint8Array
  * @returns {Uint8Array}
  */
  asPng() {
    try {
      const retptr = wasm.__wbindgen_add_to_stack_pointer(-16);
      wasm.renderedimage_asPng(retptr, this.__wbg_ptr);
      var r0 = getInt32Memory0()[retptr / 4 + 0];
      var r1 = getInt32Memory0()[retptr / 4 + 1];
      var r2 = getInt32Memory0()[retptr / 4 + 2];
      if (r2) {
        throw takeObject(r1);
      }
      return takeObject(r0);
    } finally {
      wasm.__wbindgen_add_to_stack_pointer(16);
    }
  }
  /**
  * Get the RGBA pixels of the image
  * @returns {Uint8Array}
  */
  get pixels() {
    const ret = wasm.renderedimage_pixels(this.__wbg_ptr);
    return takeObject(ret);
  }
};
var ResvgFinalization = typeof FinalizationRegistry === "undefined" ? { register: () => {
}, unregister: () => {
} } : new FinalizationRegistry((ptr) => wasm.__wbg_resvg_free(ptr >>> 0));
var Resvg = class {
  __destroy_into_raw() {
    const ptr = this.__wbg_ptr;
    this.__wbg_ptr = 0;
    ResvgFinalization.unregister(this);
    return ptr;
  }
  free() {
    const ptr = this.__destroy_into_raw();
    wasm.__wbg_resvg_free(ptr);
  }
  /**
  * @param {Uint8Array | string} svg
  * @param {string | undefined} [options]
  * @param {Array<any> | undefined} [custom_font_buffers]
  */
  constructor(svg, options, custom_font_buffers) {
    try {
      const retptr = wasm.__wbindgen_add_to_stack_pointer(-16);
      var ptr0 = isLikeNone(options) ? 0 : passStringToWasm0(options, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
      var len0 = WASM_VECTOR_LEN;
      wasm.resvg_new(retptr, addHeapObject(svg), ptr0, len0, isLikeNone(custom_font_buffers) ? 0 : addHeapObject(custom_font_buffers));
      var r0 = getInt32Memory0()[retptr / 4 + 0];
      var r1 = getInt32Memory0()[retptr / 4 + 1];
      var r2 = getInt32Memory0()[retptr / 4 + 2];
      if (r2) {
        throw takeObject(r1);
      }
      this.__wbg_ptr = r0 >>> 0;
      return this;
    } finally {
      wasm.__wbindgen_add_to_stack_pointer(16);
    }
  }
  /**
  * Get the SVG width
  * @returns {number}
  */
  get width() {
    const ret = wasm.resvg_width(this.__wbg_ptr);
    return ret;
  }
  /**
  * Get the SVG height
  * @returns {number}
  */
  get height() {
    const ret = wasm.resvg_height(this.__wbg_ptr);
    return ret;
  }
  /**
  * Renders an SVG in Wasm
  * @returns {RenderedImage}
  */
  render() {
    try {
      const retptr = wasm.__wbindgen_add_to_stack_pointer(-16);
      wasm.resvg_render(retptr, this.__wbg_ptr);
      var r0 = getInt32Memory0()[retptr / 4 + 0];
      var r1 = getInt32Memory0()[retptr / 4 + 1];
      var r2 = getInt32Memory0()[retptr / 4 + 2];
      if (r2) {
        throw takeObject(r1);
      }
      return RenderedImage.__wrap(r0);
    } finally {
      wasm.__wbindgen_add_to_stack_pointer(16);
    }
  }
  /**
  * Output usvg-simplified SVG string
  * @returns {string}
  */
  toString() {
    let deferred1_0;
    let deferred1_1;
    try {
      const retptr = wasm.__wbindgen_add_to_stack_pointer(-16);
      wasm.resvg_toString(retptr, this.__wbg_ptr);
      var r0 = getInt32Memory0()[retptr / 4 + 0];
      var r1 = getInt32Memory0()[retptr / 4 + 1];
      deferred1_0 = r0;
      deferred1_1 = r1;
      return getStringFromWasm0(r0, r1);
    } finally {
      wasm.__wbindgen_add_to_stack_pointer(16);
      wasm.__wbindgen_free(deferred1_0, deferred1_1, 1);
    }
  }
  /**
  * Calculate a maximum bounding box of all visible elements in this SVG.
  *
  * Note: path bounding box are approx values.
  * @returns {BBox | undefined}
  */
  innerBBox() {
    const ret = wasm.resvg_innerBBox(this.__wbg_ptr);
    return ret === 0 ? void 0 : BBox.__wrap(ret);
  }
  /**
  * Calculate a maximum bounding box of all visible elements in this SVG.
  * This will first apply transform.
  * Similar to `SVGGraphicsElement.getBBox()` DOM API.
  * @returns {BBox | undefined}
  */
  getBBox() {
    const ret = wasm.resvg_getBBox(this.__wbg_ptr);
    return ret === 0 ? void 0 : BBox.__wrap(ret);
  }
  /**
  * Use a given `BBox` to crop the svg. Currently this method simply changes
  * the viewbox/size of the svg and do not move the elements for simplicity
  * @param {BBox} bbox
  */
  cropByBBox(bbox) {
    _assertClass(bbox, BBox);
    wasm.resvg_cropByBBox(this.__wbg_ptr, bbox.__wbg_ptr);
  }
  /**
  * @returns {Array<any>}
  */
  imagesToResolve() {
    try {
      const retptr = wasm.__wbindgen_add_to_stack_pointer(-16);
      wasm.resvg_imagesToResolve(retptr, this.__wbg_ptr);
      var r0 = getInt32Memory0()[retptr / 4 + 0];
      var r1 = getInt32Memory0()[retptr / 4 + 1];
      var r2 = getInt32Memory0()[retptr / 4 + 2];
      if (r2) {
        throw takeObject(r1);
      }
      return takeObject(r0);
    } finally {
      wasm.__wbindgen_add_to_stack_pointer(16);
    }
  }
  /**
  * @param {string} href
  * @param {Uint8Array} buffer
  */
  resolveImage(href, buffer) {
    try {
      const retptr = wasm.__wbindgen_add_to_stack_pointer(-16);
      const ptr0 = passStringToWasm0(href, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
      const len0 = WASM_VECTOR_LEN;
      wasm.resvg_resolveImage(retptr, this.__wbg_ptr, ptr0, len0, addHeapObject(buffer));
      var r0 = getInt32Memory0()[retptr / 4 + 0];
      var r1 = getInt32Memory0()[retptr / 4 + 1];
      if (r1) {
        throw takeObject(r0);
      }
    } finally {
      wasm.__wbindgen_add_to_stack_pointer(16);
    }
  }
};
async function __wbg_load(module, imports) {
  if (typeof Response === "function" && module instanceof Response) {
    if (typeof WebAssembly.instantiateStreaming === "function") {
      try {
        return await WebAssembly.instantiateStreaming(module, imports);
      } catch (e) {
        if (module.headers.get("Content-Type") != "application/wasm") {
          console.warn("`WebAssembly.instantiateStreaming` failed because your server does not serve wasm with `application/wasm` MIME type. Falling back to `WebAssembly.instantiate` which is slower. Original error:\n", e);
        } else {
          throw e;
        }
      }
    }
    const bytes = await module.arrayBuffer();
    return await WebAssembly.instantiate(bytes, imports);
  } else {
    const instance = await WebAssembly.instantiate(module, imports);
    if (instance instanceof WebAssembly.Instance) {
      return { instance, module };
    } else {
      return instance;
    }
  }
}
function __wbg_get_imports() {
  const imports = {};
  imports.wbg = {};
  imports.wbg.__wbg_new_28c511d9baebfa89 = function(arg0, arg1) {
    const ret = new Error(getStringFromWasm0(arg0, arg1));
    return addHeapObject(ret);
  };
  imports.wbg.__wbindgen_memory = function() {
    const ret = wasm.memory;
    return addHeapObject(ret);
  };
  imports.wbg.__wbg_buffer_12d079cc21e14bdb = function(arg0) {
    const ret = getObject(arg0).buffer;
    return addHeapObject(ret);
  };
  imports.wbg.__wbg_newwithbyteoffsetandlength_aa4a17c33a06e5cb = function(arg0, arg1, arg2) {
    const ret = new Uint8Array(getObject(arg0), arg1 >>> 0, arg2 >>> 0);
    return addHeapObject(ret);
  };
  imports.wbg.__wbindgen_object_drop_ref = function(arg0) {
    takeObject(arg0);
  };
  imports.wbg.__wbg_new_63b92bc8671ed464 = function(arg0) {
    const ret = new Uint8Array(getObject(arg0));
    return addHeapObject(ret);
  };
  imports.wbg.__wbg_values_839f3396d5aac002 = function(arg0) {
    const ret = getObject(arg0).values();
    return addHeapObject(ret);
  };
  imports.wbg.__wbg_next_196c84450b364254 = function() {
    return handleError(function(arg0) {
      const ret = getObject(arg0).next();
      return addHeapObject(ret);
    }, arguments);
  };
  imports.wbg.__wbg_done_298b57d23c0fc80c = function(arg0) {
    const ret = getObject(arg0).done;
    return ret;
  };
  imports.wbg.__wbg_value_d93c65011f51a456 = function(arg0) {
    const ret = getObject(arg0).value;
    return addHeapObject(ret);
  };
  imports.wbg.__wbg_instanceof_Uint8Array_2b3bbecd033d19f6 = function(arg0) {
    let result;
    try {
      result = getObject(arg0) instanceof Uint8Array;
    } catch (_) {
      result = false;
    }
    const ret = result;
    return ret;
  };
  imports.wbg.__wbindgen_string_get = function(arg0, arg1) {
    const obj = getObject(arg1);
    const ret = typeof obj === "string" ? obj : void 0;
    var ptr1 = isLikeNone(ret) ? 0 : passStringToWasm0(ret, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
    var len1 = WASM_VECTOR_LEN;
    getInt32Memory0()[arg0 / 4 + 1] = len1;
    getInt32Memory0()[arg0 / 4 + 0] = ptr1;
  };
  imports.wbg.__wbg_new_16b304a2cfa7ff4a = function() {
    const ret = new Array();
    return addHeapObject(ret);
  };
  imports.wbg.__wbindgen_string_new = function(arg0, arg1) {
    const ret = getStringFromWasm0(arg0, arg1);
    return addHeapObject(ret);
  };
  imports.wbg.__wbg_push_a5b05aedc7234f9f = function(arg0, arg1) {
    const ret = getObject(arg0).push(getObject(arg1));
    return ret;
  };
  imports.wbg.__wbg_length_c20a40f15020d68a = function(arg0) {
    const ret = getObject(arg0).length;
    return ret;
  };
  imports.wbg.__wbg_set_a47bac70306a19a7 = function(arg0, arg1, arg2) {
    getObject(arg0).set(getObject(arg1), arg2 >>> 0);
  };
  imports.wbg.__wbindgen_throw = function(arg0, arg1) {
    throw new Error(getStringFromWasm0(arg0, arg1));
  };
  return imports;
}
function __wbg_init_memory(imports, maybe_memory) {
}
function __wbg_finalize_init(instance, module) {
  wasm = instance.exports;
  __wbg_init.__wbindgen_wasm_module = module;
  cachedInt32Memory0 = null;
  cachedUint8Memory0 = null;
  return wasm;
}
async function __wbg_init(input) {
  if (wasm !== void 0)
    return wasm;
  if (typeof input === "undefined") {
    input = new URL("index_bg.wasm", void 0);
  }
  const imports = __wbg_get_imports();
  if (typeof input === "string" || typeof Request === "function" && input instanceof Request || typeof URL === "function" && input instanceof URL) {
    input = fetch(input);
  }
  __wbg_init_memory(imports);
  const { instance, module } = await __wbg_load(await input, imports);
  return __wbg_finalize_init(instance, module);
}
var dist_default = __wbg_init;
var initialized = false;
var initWasm = async (module_or_path) => {
  if (initialized) {
    throw new Error("Already initialized. The `initWasm()` function can be used only once.");
  }
  await dist_default(await module_or_path);
  initialized = true;
};
var Resvg2 = class extends Resvg {
  /**
   * @param {Uint8Array | string} svg
   * @param {ResvgRenderOptions | undefined} options
   */
  constructor(svg, options) {
    if (!initialized)
      throw new Error("Wasm has not been initialized. Call `initWasm()` function.");
    const font = options?.font;
    if (!!font && isCustomFontsOptions(font)) {
      const serializableOptions = {
        ...options,
        font: {
          ...font,
          fontBuffers: void 0
        }
      };
      super(svg, JSON.stringify(serializableOptions), font.fontBuffers);
    } else {
      super(svg, JSON.stringify(options));
    }
  }
};
function isCustomFontsOptions(value) {
  return Object.prototype.hasOwnProperty.call(value, "fontBuffers");
}

// src/frame-feed.ts
var TV_INTEGRATIONS = [
  "samsungtv",
  "smartthings",
  "samsungtv_smart",
  "samsung_frame",
  "framedeck",
  "frame_art_shuffler",
  "samsung_frame_art"
];
var ART_DOMAINS = ["samsung_frame", "framedeck", "samsungtv_smart", "frame_art_shuffler", "samsung_frame_art"];
var FRAME_TEMPLATE = `{%- set ns = namespace(weather=[], cal=[], locks=[], doors=[], covers=[], climate=[], alarm=[], tv=[], on=0, total=0) -%}
{%- for s in states.weather -%}
{%- set ns.weather = ns.weather + [{'id': s.entity_id, 'name': s.name, 'state': s.state,
  'temperature': s.attributes.get('temperature'), 'unit': s.attributes.get('temperature_unit'),
  'humidity': s.attributes.get('humidity')}] -%}
{%- endfor -%}
{%- for s in states.calendar -%}
{%- set ns.cal = ns.cal + [{'id': s.entity_id, 'name': s.name, 'state': s.state}] -%}
{%- endfor -%}
{%- for s in states.lock -%}
{%- set ns.locks = ns.locks + [{'id': s.entity_id, 'name': s.name, 'state': s.state}] -%}
{%- endfor -%}
{%- for s in states.binary_sensor | selectattr('attributes.device_class', 'defined')
     | selectattr('attributes.device_class', 'in', ['door', 'garage_door', 'opening']) -%}
{%- set ns.doors = ns.doors + [{'id': s.entity_id, 'name': s.name, 'state': s.state, 'kind': s.attributes.get('device_class')}] -%}
{%- endfor -%}
{%- for s in states.cover | selectattr('attributes.device_class', 'defined')
     | selectattr('attributes.device_class', 'in', ['garage', 'gate', 'door']) -%}
{%- set ns.covers = ns.covers + [{'id': s.entity_id, 'name': s.name, 'state': s.state, 'kind': s.attributes.get('device_class')}] -%}
{%- endfor -%}
{%- for s in states.climate -%}
{%- set ns.climate = ns.climate + [{'id': s.entity_id, 'name': s.name, 'state': s.state,
  'current': s.attributes.get('current_temperature'), 'target': s.attributes.get('temperature'),
  'action': s.attributes.get('hvac_action')}] -%}
{%- endfor -%}
{%- for s in states.alarm_control_panel -%}
{%- set ns.alarm = ns.alarm + [{'id': s.entity_id, 'name': s.name, 'state': s.state}] -%}
{%- endfor -%}
{%- for s in states.light -%}
{%- set ns.total = ns.total + 1 -%}
{%- if s.state == 'on' -%}{%- set ns.on = ns.on + 1 -%}{%- endif -%}
{%- endfor -%}
{%- for i in ${JSON.stringify(TV_INTEGRATIONS).replace(/"/g, "'")} -%}
{%- for e in integration_entities(i) -%}
{%- set d = device_id(e) -%}
{%- set model = (device_attr(d, 'model') or '') if d else '' -%}
{%- set dname = ((device_attr(d, 'name_by_user') or device_attr(d, 'name')) or '') if d else '' -%}
{%- if i != 'smartthings' or 'TV' in dname or 'Frame' in dname or 'LS0' in model or 'TV' in model -%}
{%- set s = states[e] -%}
{%- set ns.tv = ns.tv + [{'id': e, 'integration': i, 'state': s.state if s else 'missing',
  'name': s.name if s else e, 'device': dname, 'deviceId': d,
  'manufacturer': device_attr(d, 'manufacturer') if d else none, 'model': model,
  'modelId': device_attr(d, 'model_id') if d else none, 'sw': device_attr(d, 'sw_version') if d else none,
  'area': area_name(e)}] -%}
{%- endif -%}
{%- endfor -%}
{%- endfor -%}
{%- set sun = states.sun.sun -%}
{{ {'now': now().isoformat(),
    'sun': {'state': sun.state, 'elevation': sun.attributes.get('elevation'), 'azimuth': sun.attributes.get('azimuth')} if sun else none,
    'weather': ns.weather, 'calendars': ns.cal, 'locks': ns.locks, 'doors': ns.doors, 'covers': ns.covers,
    'climate': ns.climate, 'alarm': ns.alarm, 'lights': {'on': ns.on, 'total': ns.total}, 'tv': ns.tv} | tojson }}`;
var MAX_ITEMS = 60;
var ENTITY = /^[a-z_]+\.[a-z0-9_]+$/;
var str = (v, max = 120) => typeof v === "string" && v.length > 0 ? v.slice(0, max) : null;
var num = (v) => {
  const n = typeof v === "number" ? v : typeof v === "string" && v.trim() !== "" ? Number(v) : NaN;
  return Number.isFinite(n) ? n : null;
};
var list = (v) => Array.isArray(v) ? v.filter((x) => x && typeof x === "object").slice(0, MAX_ITEMS) : [];
function named(o, domain) {
  const id = str(o.id, 255);
  if (!id || !ENTITY.test(id) || !id.startsWith(domain + ".")) return null;
  return { id, name: str(o.name) ?? id, state: str(o.state, 40) ?? "unknown" };
}
function each(v, domain, extra) {
  const out = [];
  for (const o of list(v)) {
    const n = named(o, domain);
    if (n) out.push({ ...n, ...extra(o) });
  }
  return out;
}
function cleanGlance(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) throw new Error("Home Assistant answered in an unexpected shape");
  const o = raw;
  const sun = o.sun && typeof o.sun === "object" ? o.sun : null;
  const lights = o.lights && typeof o.lights === "object" ? o.lights : {};
  const tv = [];
  for (const t of list(o.tv)) {
    const id = str(t.id, 255);
    const integration = str(t.integration, 40);
    if (!id || !ENTITY.test(id) || !integration || !TV_INTEGRATIONS.includes(integration)) continue;
    tv.push({
      id,
      integration,
      name: str(t.name) ?? id,
      state: str(t.state, 40) ?? "unknown",
      device: str(t.device),
      deviceId: str(t.deviceId, 64),
      manufacturer: str(t.manufacturer, 64),
      model: str(t.model, 64),
      modelId: str(t.modelId, 64),
      sw: str(t.sw, 64),
      area: str(t.area, 100)
    });
  }
  return {
    haNow: str(o.now, 40),
    sun: sun ? { state: str(sun.state, 40) ?? "unknown", elevation: num(sun.elevation), azimuth: num(sun.azimuth) } : null,
    weather: each(o.weather, "weather", (w) => ({ temperature: num(w.temperature), unit: str(w.unit, 8), humidity: num(w.humidity) })),
    calendars: each(o.calendars, "calendar", () => ({})),
    locks: each(o.locks, "lock", () => ({})),
    doors: each(o.doors, "binary_sensor", (d) => ({ kind: str(d.kind, 24) })),
    covers: each(o.covers, "cover", (d) => ({ kind: str(d.kind, 24) })),
    climate: each(o.climate, "climate", (c) => ({ current: num(c.current), target: num(c.target), action: str(c.action, 24) })),
    alarm: each(o.alarm, "alarm_control_panel", () => ({})),
    lights: { on: Math.max(0, num(lights.on) ?? 0), total: Math.max(0, num(lights.total) ?? 0) },
    tv
  };
}
function cleanArtServices(raw) {
  const out = {};
  for (const d of list(Array.isArray(raw) ? raw : [])) {
    const domain = str(d.domain, 40);
    if (!domain || !ART_DOMAINS.includes(domain)) continue;
    const services = d.services && typeof d.services === "object" ? Object.keys(d.services) : [];
    out[domain] = services.filter((s) => /^[a-z0-9_]{1,64}$/.test(s)).slice(0, 40);
  }
  return out;
}
function responseFor(raw, entity) {
  if (!raw || typeof raw !== "object") return null;
  const o = raw;
  const map = o.service_response && typeof o.service_response === "object" ? o.service_response : o;
  const v = map[entity];
  return v && typeof v === "object" ? v : null;
}
function cleanDaily(raw, entity) {
  const r = responseFor(raw, entity);
  return list(r?.forecast).slice(0, 7).flatMap((f) => {
    const datetime = str(f.datetime, 40);
    if (!datetime) return [];
    return [{ datetime, condition: str(f.condition, 24), high: num(f.temperature), low: num(f.templow), precipitationChance: num(f.precipitation_probability) }];
  });
}
function cleanHourly(raw, entity) {
  const r = responseFor(raw, entity);
  return list(r?.forecast).slice(0, 24).flatMap((f) => {
    const datetime = str(f.datetime, 40);
    if (!datetime) return [];
    return [{ datetime, condition: str(f.condition, 24), temperature: num(f.temperature), precipitationChance: num(f.precipitation_probability) }];
  });
}
function cleanEvents(raw, calendars) {
  const out = [];
  for (const cal of calendars) {
    const r = responseFor(raw, cal);
    for (const e of list(r?.events)) {
      const start = str(e.start, 40);
      const summary = str(e.summary, 120);
      if (!start || !summary) continue;
      out.push({ calendar: cal, start, end: str(e.end, 40), allDay: /^\d{4}-\d{2}-\d{2}$/.test(start), summary });
    }
  }
  return out.sort((a, b) => a.start.localeCompare(b.start)).slice(0, 40);
}
var GLANCE_TIMEOUT_MS = 2e4;
var CAMERA_TIMEOUT_MS = 15e3;
var CAMERA_MAX_BYTES = 4e6;
async function cameraSnapshot(token, entityId, fetcher = fetch, base = "http://supervisor/core/api") {
  if (!/^camera\.[a-z0-9_]+$/.test(entityId)) return null;
  try {
    const res = await fetcher(`${base}/camera_proxy/${entityId}`, {
      headers: { Authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(CAMERA_TIMEOUT_MS)
    });
    const type = (res.headers.get("content-type") ?? "").split(";")[0].trim().toLowerCase();
    if (!res.ok || type !== "image/jpeg" && type !== "image/png") {
      await res.body?.cancel();
      return null;
    }
    const bytes = new Uint8Array(await res.arrayBuffer());
    if (bytes.length < 100 || bytes.length > CAMERA_MAX_BYTES) return null;
    return `data:${type};base64,${Buffer.from(bytes).toString("base64")}`;
  } catch {
    return null;
  }
}
function pickCamera(option, cameras) {
  const o = option.trim().toLowerCase();
  if (o === "off" || o === "none") return null;
  if (o) return cameras.includes(o) ? o : null;
  return cameras.find((c) => /door|bell/.test(c)) ?? null;
}
function supervisorApi(token, fetcher = fetch, base = "http://supervisor/core/api") {
  return async (path, body) => {
    const res = await fetcher(`${base}${path.replace(/^\/api/, "")}`, {
      method: body === void 0 ? "GET" : "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: body === void 0 ? void 0 : JSON.stringify(body),
      signal: AbortSignal.timeout(GLANCE_TIMEOUT_MS)
    });
    if (!res.ok) {
      await res.body?.cancel();
      throw new Error(`Home Assistant answered ${res.status}`);
    }
    try {
      return JSON.parse(await res.text());
    } catch {
      throw new Error("Home Assistant answered in an unexpected shape");
    }
  };
}
function pickWeather(list2) {
  const ok = list2.filter((w) => w.state !== "unavailable" && w.state !== "unknown");
  return ok.find((w) => /home/.test(w.id)) ?? ok[0] ?? null;
}
function dayBounds(haNow, fallback) {
  const m = haNow?.match(/^(\d{4}-\d{2}-\d{2})T.*?([+-]\d{2}:\d{2}|Z)$/);
  if (m) return { start: `${m[1]}T00:00:00${m[2]}`, end: `${m[1]}T23:59:59${m[2]}` };
  const d = fallback.toISOString().slice(0, 10);
  return { start: `${d}T00:00:00Z`, end: `${d}T23:59:59Z` };
}
async function frameGlance(ha, now = /* @__PURE__ */ new Date()) {
  const base = cleanGlance(await ha("/api/template", { template: FRAME_TEMPLATE }));
  const problems = [];
  let artServices = {};
  try {
    artServices = cleanArtServices(await ha("/api/services"));
  } catch (e) {
    problems.push(`services: ${e.message}`);
  }
  let daily = [];
  let hourly = [];
  const wx = pickWeather(base.weather);
  if (wx) {
    try {
      daily = cleanDaily(await ha("/api/services/weather/get_forecasts?return_response", { entity_id: wx.id, type: "daily" }), wx.id);
    } catch (e) {
      problems.push(`daily forecast: ${e.message}`);
    }
    try {
      hourly = cleanHourly(await ha("/api/services/weather/get_forecasts?return_response", { entity_id: wx.id, type: "hourly" }), wx.id);
    } catch (e) {
      problems.push(`hourly forecast: ${e.message}`);
    }
  }
  let events = [];
  const cals = base.calendars.filter((c) => c.state !== "unavailable").map((c) => c.id);
  if (cals.length > 0) {
    const { start, end } = dayBounds(base.haNow, now);
    try {
      events = cleanEvents(
        await ha("/api/services/calendar/get_events?return_response", { entity_id: cals, start_date_time: start, end_date_time: end }),
        cals
      );
    } catch (e) {
      problems.push(`calendar: ${e.message}`);
    }
  }
  return { takenAt: now.toISOString(), ...base, daily, hourly, events, artServices, problems };
}

// src/glance.ts
var DEFAULT_TIME_ZONE = "America/New_York";
var CONDITIONS = {
  sunny: ["clear", "Sunny"],
  "clear-night": ["clear", "Clear"],
  partlycloudy: ["partlycloudy", "Partly cloudy"],
  cloudy: ["cloudy", "Cloudy"],
  rainy: ["rainy", "Rain"],
  pouring: ["pouring", "Heavy rain"],
  snowy: ["snowy", "Snow"],
  "snowy-rainy": ["snowy", "Sleet"],
  fog: ["fog", "Fog"],
  hail: ["pouring", "Hail"],
  lightning: ["lightning", "Thunderstorms"],
  "lightning-rainy": ["lightning", "Thunderstorms"],
  windy: ["windy", "Windy"],
  "windy-variant": ["windy", "Windy and cloudy"],
  exceptional: ["cloudy", "Unusual weather"]
};
function condition(state) {
  const c = CONDITIONS[state ?? ""];
  return c ? { condition: c[0], words: c[1] } : { condition: "partlycloudy", words: "Weather" };
}
var WET = /* @__PURE__ */ new Set(["rainy", "pouring", "snowy", "snowy-rainy", "hail", "lightning-rainy"]);
function clock(iso, tz) {
  return new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit", timeZone: tz }).format(new Date(iso)).replace(":00", "");
}
function localDay(ms, tz) {
  const parts = new Intl.DateTimeFormat("en-US", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date(ms));
  const get = (t) => parts.find((p) => p.type === t)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")}`;
}
function outlook(g, nowMs, tz) {
  const current = g.weather.find((w) => w.state !== "unavailable");
  const wetNow = WET.has(current?.state ?? "");
  const ahead = g.hourly.filter((h) => Date.parse(h.datetime) > nowMs).slice(0, 12);
  if (wetNow) {
    const dry = ahead.find((h) => !WET.has(h.condition ?? "") && (h.precipitationChance ?? 0) < 40);
    const kind = current?.state === "snowy" ? "Snow" : "Rain";
    return dry ? `${kind} until ${clock(dry.datetime, tz)}` : `${kind} for the rest of the day`;
  }
  const wet = ahead.find((h) => WET.has(h.condition ?? "") || (h.precipitationChance ?? 0) >= 50);
  if (wet) {
    const kind = wet.condition === "snowy" || wet.condition === "snowy-rainy" ? "Snow" : "Rain";
    return `${kind} likely after ${clock(wet.datetime, tz)}`;
  }
  const hour = Number(new Intl.DateTimeFormat("en-US", { hour: "numeric", hourCycle: "h23", timeZone: tz }).format(new Date(nowMs)));
  if (hour >= 18) {
    const today = localDay(nowMs, tz);
    const tomorrow = g.daily.find((d) => localDay(Date.parse(d.datetime), tz) > today);
    if (tomorrow && tomorrow.high !== null) {
      return `Tomorrow ${Math.round(tomorrow.high)}\xB0, ${condition(tomorrow.condition).words.toLowerCase()}`;
    }
  }
  return void 0;
}
function upcoming(g, nowMs, tz, extra = []) {
  const today = localDay(nowMs, tz);
  const seen = /* @__PURE__ */ new Set();
  const out = [...extra];
  for (const e of g.events) {
    const key = `${e.start}|${e.summary}`;
    if (seen.has(key)) continue;
    seen.add(key);
    if (e.allDay) {
      if (e.start.slice(0, 10) <= today && (!e.end || e.end.slice(0, 10) > today || e.end.slice(0, 10) === e.start.slice(0, 10)))
        out.push({ when: "All day", title: e.summary, sort: "0" });
      continue;
    }
    const end = e.end ? Date.parse(e.end) : Date.parse(e.start) + 36e5;
    if (end <= nowMs || localDay(Date.parse(e.start), tz) !== today) continue;
    out.push({ when: clock(e.start, tz), title: e.summary, sort: `1${e.start}` });
  }
  return out.sort((a, b) => a.sort.localeCompare(b.sort)).map(({ when, title }) => ({ when, title }));
}
function doorName(name) {
  if (/slid/i.test(name)) return "Sliding door";
  const n = name.replace(/^door\s*-\s*/i, "").replace(/\s*(sensor|lock)\b/gi, "").trim();
  return n || "A door";
}
function houseTiles(g, lockSensors = []) {
  const tiles = [];
  const locks = g.locks.filter((l) => l.state !== "unavailable" && l.state !== "unknown");
  const sensorLocks = g.doors.filter((d) => lockSensors.includes(d.id) && d.state !== "unavailable" && d.state !== "unknown");
  const openDoors = g.doors.filter((d) => d.kind !== "garage_door" && d.state === "on" && !lockSensors.includes(d.id));
  if (locks.length || sensorLocks.length) {
    const unlocked = [
      ...locks.filter((l) => l.state !== "locked").map(() => "Unlocked"),
      ...sensorLocks.filter((d) => d.state === "on").map((d) => `${doorName(d.name)} unlocked`)
    ];
    tiles.push(unlocked.length === 0 ? { label: "Doors", value: "Locked" } : { label: "Doors", value: unlocked.length === 1 ? unlocked[0] : `${unlocked.length} unlocked`, alert: true });
  } else if (g.doors.some((d) => d.kind !== "garage_door")) {
    tiles.push(openDoors.length === 0 ? { label: "Doors", value: "Closed" } : { label: "Doors", value: openDoors.length === 1 ? "Open" : `${openDoors.length} open`, alert: true });
  }
  const garage = g.covers.filter((c) => c.kind === "garage" && c.state !== "unavailable");
  const garageSensors = g.doors.filter((d) => d.kind === "garage_door" && d.state !== "unavailable");
  if (garage.length) {
    const open = garage.filter((c) => c.state !== "closed");
    tiles.push(open.length === 0 ? { label: "Garage", value: "Closed" } : { label: "Garage", value: "Open", alert: true });
  } else if (garageSensors.length) {
    const open = garageSensors.filter((d) => d.state === "on");
    tiles.push(open.length === 0 ? { label: "Garage", value: "Closed" } : { label: "Garage", value: "Open", alert: true });
  }
  const temps = g.climate.map((c) => c.current).filter((t) => t !== null);
  if (temps.length) tiles.push({ label: "Inside", value: `${Math.round(temps.reduce((a, b) => a + b, 0) / temps.length)}\xB0` });
  const alarm = g.alarm.find((a) => a.state !== "unavailable");
  if (alarm && tiles.length < 4) {
    const armed = alarm.state.startsWith("armed");
    tiles.push({ label: "Alarm", value: armed ? "Armed" : alarm.state === "triggered" ? "Sounding" : "Off", alert: alarm.state === "triggered" });
  }
  return tiles.slice(0, 4);
}
function toGlanceData(g, net, nowMs, tz = DEFAULT_TIME_ZONE, extra = [], lockSensors = []) {
  const w = g.weather.find((x) => x.state !== "unavailable" && x.state !== "unknown");
  const today = localDay(nowMs, tz);
  const day = g.daily.find((d) => localDay(Date.parse(d.datetime), tz) === today) ?? g.daily[0];
  const sun = g.sun && g.sun.elevation !== null && g.sun.azimuth !== null ? { elevation: g.sun.elevation, azimuth: g.sun.azimuth } : void 0;
  const c = condition(w?.state);
  const words = sun && sun.elevation < -6 && c.words === "Sunny" ? "Clear" : c.words;
  return {
    now: new Date(nowMs).toISOString(),
    timeZone: tz,
    sun,
    weather: w && w.temperature !== null ? {
      temperature: w.temperature,
      condition: c.condition,
      summary: words,
      high: day?.high ?? void 0,
      low: day?.low ?? void 0,
      outlook: outlook(g, nowMs, tz)
    } : void 0,
    // The calendar is off for now: only games and the front door make the Today list.
    events: upcoming({ ...g, events: [] }, nowMs, tz, extra),
    house: houseTiles(g, lockSensors),
    network: net
  };
}
function found(g, nowMs) {
  return {
    at: nowMs,
    tv: g.tv.slice(0, 30).map(({ id, integration, state, device, manufacturer, model, modelId, sw, area }) => ({ id, integration, state, device, manufacturer, model, modelId, sw, area })),
    artServices: g.artServices,
    weather: g.weather.find((w) => w.state !== "unavailable")?.id ?? null,
    calendars: g.calendars.slice(0, 20).map(({ id, name }) => ({ id, name })),
    counts: {
      locks: g.locks.length,
      doors: g.doors.length,
      covers: g.covers.length,
      climate: g.climate.length,
      lights: g.lights.total,
      alarm: g.alarm.length,
      events: g.events.length
    },
    problems: g.problems.slice(0, 10)
  };
}

// src/render.ts
var WIDTH = 3840;
var HEIGHT = 2160;
var M = 180;
var ART = { x: M, y: M, w: 2040, h: HEIGHT - 2 * M };
var COL = { x: 2400, w: WIDTH - M - 2400 };
var SERIF = "Instrument Serif";
var SANS = "IBM Plex Sans";
function esc(s) {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
}
function fit(s, px, maxWidth, em = 0.46) {
  const max = Math.max(1, Math.floor(maxWidth / (px * em)));
  const clean = s.replace(/\s+/g, " ").trim();
  return clean.length <= max ? clean : clean.slice(0, max - 1).trimEnd() + "\u2026";
}
function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = a + 1831565813 >>> 0;
    let t = a;
    t = Math.imul(t ^ t >>> 15, t | 1);
    t ^= t + Math.imul(t ^ t >>> 7, t | 61);
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
function hash(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}
function mix(a, b, t) {
  const pa = parseInt(a.slice(1), 16);
  const pb = parseInt(b.slice(1), 16);
  const ch = (shift) => Math.round((pa >> shift & 255) * (1 - t) + (pb >> shift & 255) * t);
  return "#" + (1 << 24 | ch(16) << 16 | ch(8) << 8 | ch(0)).toString(16).slice(1);
}
function moonPhase(date) {
  const synodic = 29.530588853;
  const knownNew = Date.UTC(2e3, 0, 6, 18, 14);
  const days = (date.getTime() - knownNew) / 864e5;
  return (days % synodic + synodic) % synodic / synodic;
}
function lightOf(elevation) {
  if (elevation === void 0) return "day";
  if (elevation < -6) return "night";
  if (elevation < 0) return "twilight";
  if (elevation < 10) return "golden";
  return "day";
}
function palette(light, condition2) {
  const dark = light === "night";
  const base = dark ? {
    paper: "#14161b",
    ink: "#ece6da",
    muted: "#8f8a80",
    rule: "#2c2f36",
    accent: "#e3925f",
    sky: ["#0d1424", "#1b2740", "#33405a"],
    hills: ["#2a3346", "#1c2333", "#11151f"],
    sun: "#f2ead8",
    glow: "#9fb3d9",
    cloud: "#4a5570",
    weatherInk: "#ece6da"
  } : {
    paper: "#f2ede5",
    ink: "#23211e",
    muted: "#7b756b",
    rule: "#d8cfc2",
    accent: "#b4552d",
    sky: ["#8fb3cf", "#c4d6e0", "#efe3cf"],
    hills: ["#9fae9c", "#6f8270", "#3f4f43"],
    sun: "#fff6e3",
    glow: "#ffe2b0",
    cloud: "#ffffff",
    weatherInk: "#23211e"
  };
  if (light === "twilight") {
    base.sky = ["#2c3757", "#8a6f8e", "#e7a77f"];
    base.hills = ["#6c5f74", "#463f55", "#272535"];
    base.glow = "#f6b58a";
    base.cloud = "#c9a3a8";
  } else if (light === "golden") {
    base.sky = ["#7d9fc0", "#e6c39d", "#f4d6a8"];
    base.hills = ["#b49d82", "#7d7160", "#4a4337"];
    base.glow = "#ffd18a";
  }
  const overcast = ["cloudy", "rainy", "pouring", "snowy", "fog", "lightning"].includes(condition2);
  if (overcast) {
    const grey = dark ? "#262a33" : "#c8c9c6";
    base.sky = base.sky.map((c, i) => mix(c, grey, i === 2 ? 0.55 : 0.7));
    base.hills = base.hills.map((c) => mix(c, dark ? "#1a1d24" : "#8c918b", 0.35));
    base.cloud = dark ? "#3b4150" : "#e9e9e6";
  }
  if (condition2 === "snowy") {
    base.hills = dark ? ["#4a5060", "#3a3f4d", "#2a2e39"] : ["#e7e9ea", "#d3d8da", "#b9c0c3"];
  }
  return base;
}
function ridge(rand, y0, amp, w, h) {
  const phases = [rand() * 6.28, rand() * 6.28, rand() * 6.28];
  const freqs = [1.1 + rand() * 0.6, 2.7 + rand() * 1.2, 6 + rand() * 3];
  const weights = [1, 0.38, 0.12];
  const steps = 48;
  const pts = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    let y = 0;
    for (let k = 0; k < 3; k++) y += weights[k] * Math.sin(t * freqs[k] * Math.PI + phases[k]);
    pts.push([t * w, y0 - y * amp]);
  }
  const at = (i) => pts[i];
  let d = `M0 ${h} L${at(0)[0].toFixed(1)} ${at(0)[1].toFixed(1)}`;
  for (let i = 1; i < pts.length - 1; i++) {
    const mx = (at(i)[0] + at(i + 1)[0]) / 2;
    const my = (at(i)[1] + at(i + 1)[1]) / 2;
    d += ` Q${at(i)[0].toFixed(1)} ${at(i)[1].toFixed(1)} ${mx.toFixed(1)} ${my.toFixed(1)}`;
  }
  const last = at(pts.length - 1);
  d += ` L${last[0].toFixed(1)} ${last[1].toFixed(1)} L${w} ${h} Z`;
  return d;
}
function painting(data, p, light, condition2, rand) {
  const { w, h } = ART;
  const horizon = h * 0.64;
  const out = [];
  out.push(`<defs>
    <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="${p.sky[0]}"/>
      <stop offset="0.55" stop-color="${p.sky[1]}"/>
      <stop offset="1" stop-color="${p.sky[2]}"/>
    </linearGradient>
    <radialGradient id="glow" cx="0.5" cy="0.5" r="0.5">
      <stop offset="0" stop-color="${p.glow}" stop-opacity="0.55"/>
      <stop offset="0.4" stop-color="${p.glow}" stop-opacity="0.18"/>
      <stop offset="1" stop-color="${p.glow}" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="haze" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="${p.sky[2]}" stop-opacity="0"/>
      <stop offset="0.55" stop-color="${p.sky[2]}" stop-opacity="0.5"/>
      <stop offset="1" stop-color="${p.sky[2]}" stop-opacity="0"/>
    </linearGradient>
    <radialGradient id="cloud" cx="0.5" cy="0.5" r="0.5">
      <stop offset="0" stop-color="${p.cloud}" stop-opacity="1"/>
      <stop offset="0.45" stop-color="${p.cloud}" stop-opacity="0.75"/>
      <stop offset="1" stop-color="${p.cloud}" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="fogband" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="${p.cloud}" stop-opacity="0"/>
      <stop offset="0.5" stop-color="${p.cloud}" stop-opacity="0.45"/>
      <stop offset="1" stop-color="${p.cloud}" stop-opacity="0"/>
    </linearGradient>
    <clipPath id="frame"><rect width="${w}" height="${h}"/></clipPath>
  </defs>`);
  out.push(`<g clip-path="url(#frame)">`);
  out.push(`<rect width="${w}" height="${h}" fill="url(#sky)"/>`);
  if (light === "night" && (condition2 === "clear" || condition2 === "partlycloudy" || condition2 === "windy")) {
    for (let i = 0; i < 140; i++) {
      const x = rand() * w;
      const y = rand() * horizon * 0.9;
      const r = 1.6 + rand() * 2.6;
      out.push(`<circle cx="${x.toFixed(0)}" cy="${y.toFixed(0)}" r="${r.toFixed(1)}" fill="#f4efe2" opacity="${(0.25 + rand() * 0.6).toFixed(2)}"/>`);
    }
  }
  const el = data.sun?.elevation ?? 35;
  const az = data.sun?.azimuth ?? 180;
  const overcast = ["cloudy", "rainy", "pouring", "snowy", "fog", "lightning"].includes(condition2);
  if (el > -2) {
    const x = w * (0.08 + 0.84 * Math.min(1, Math.max(0, (az - 90) / 180)));
    const y = horizon - (horizon - h * 0.1) * Math.min(1, Math.max(0, el) / 60) + 20;
    const glowR = overcast ? 520 : 680;
    out.push(`<circle cx="${x.toFixed(0)}" cy="${y.toFixed(0)}" r="${glowR}" fill="url(#glow)" opacity="${overcast ? 0.55 : 1}"/>`);
    out.push(`<circle cx="${x.toFixed(0)}" cy="${y.toFixed(0)}" r="104" fill="${p.sun}" opacity="${overcast ? 0.35 : 0.96}"/>`);
  } else if (el >= -6) {
    const x = w * (0.08 + 0.84 * Math.min(1, Math.max(0, (az - 90) / 180)));
    out.push(`<ellipse cx="${x.toFixed(0)}" cy="${horizon.toFixed(0)}" rx="900" ry="420" fill="url(#glow)" opacity="0.9"/>`);
  } else {
    const phase = moonPhase(new Date(data.now));
    const x = w * 0.72;
    const y = h * 0.2;
    const r = 92;
    const lit = Math.cos(phase * 2 * Math.PI);
    const waxing = phase < 0.5;
    const rx = Math.abs(lit) * r;
    const sweepOuter = waxing ? 1 : 0;
    const sweepInner = lit > 0 === waxing ? 0 : 1;
    out.push(`<circle cx="${x}" cy="${y}" r="520" fill="url(#glow)" opacity="${overcast ? 0.25 : 0.5}"/>`);
    out.push(`<circle cx="${x}" cy="${y}" r="${r}" fill="${p.sun}" opacity="0.08"/>`);
    out.push(
      `<path d="M${x} ${y - r} A${r} ${r} 0 0 ${sweepOuter} ${x} ${y + r} A${rx.toFixed(1)} ${r} 0 0 ${sweepInner} ${x} ${y - r} Z" fill="${p.sun}" opacity="${overcast ? 0.4 : 0.92}"/>`
    );
  }
  const cloudCount = { clear: 0, partlycloudy: 4, windy: 5, cloudy: 9, rainy: 10, pouring: 12, snowy: 10, fog: 6, lightning: 11 }[condition2];
  for (let i = 0; i < cloudCount; i++) {
    const cx = rand() * w;
    const cy = h * (0.08 + rand() * 0.42);
    const rx = 380 + rand() * 520;
    const ry = 110 + rand() * 120;
    const op = overcast ? 0.35 + rand() * 0.3 : 0.45 + rand() * 0.35;
    out.push(`<ellipse cx="${cx.toFixed(0)}" cy="${cy.toFixed(0)}" rx="${rx.toFixed(0)}" ry="${ry.toFixed(0)}" fill="url(#cloud)" opacity="${op.toFixed(2)}"/>`);
  }
  const ridges = [
    ridge(rand, horizon - 40, 70, w, h),
    ridge(rand, horizon + 110, 95, w, h),
    ridge(rand, horizon + 300, 120, w, h)
  ];
  out.push(`<path d="${ridges[0]}" fill="${p.hills[0]}"/>`);
  out.push(`<rect y="${horizon - 220}" width="${w}" height="${360}" fill="url(#haze)"/>`);
  out.push(`<path d="${ridges[1]}" fill="${p.hills[1]}"/>`);
  out.push(`<path d="${ridges[2]}" fill="${p.hills[2]}"/>`);
  if (condition2 === "rainy" || condition2 === "pouring" || condition2 === "lightning") {
    const n = condition2 === "pouring" ? 420 : 240;
    const lines = [];
    for (let i = 0; i < n; i++) {
      const x = rand() * (w + 200) - 100;
      const y = rand() * h;
      const len = 70 + rand() * 90;
      lines.push(`M${x.toFixed(0)} ${y.toFixed(0)}l${(-len * 0.22).toFixed(0)} ${len.toFixed(0)}`);
    }
    out.push(`<path d="${lines.join("")}" stroke="${light === "night" ? "#9aa6bf" : "#ffffff"}" stroke-width="2.4" stroke-linecap="round" opacity="0.4"/>`);
  } else if (condition2 === "snowy") {
    for (let i = 0; i < 380; i++) {
      out.push(`<circle cx="${(rand() * w).toFixed(0)}" cy="${(rand() * h).toFixed(0)}" r="${(2.5 + rand() * 5).toFixed(1)}" fill="#ffffff" opacity="${(0.45 + rand() * 0.45).toFixed(2)}"/>`);
    }
  } else if (condition2 === "fog") {
    for (let i = 0; i < 5; i++) {
      out.push(`<rect x="0" y="${(horizon - 320 + i * 170).toFixed(0)}" width="${w}" height="260" fill="url(#fogband)"/>`);
    }
  }
  out.push(`</g>`);
  return out.join("\n");
}
function caps(text, x, y, p, size = 40, anchor = "start", fill) {
  return `<text x="${x}" y="${y}" font-family="${SANS}" font-weight="500" font-size="${size}" letter-spacing="${(size * 0.22).toFixed(1)}" fill="${fill ?? p.muted}" text-anchor="${anchor}">${esc(text.toUpperCase())}</text>`;
}
function label(data, p, COL2, captionX) {
  const now = new Date(data.now);
  const tz = data.timeZone;
  const weekday = new Intl.DateTimeFormat("en-US", { weekday: "long", timeZone: tz }).format(now);
  const day = new Intl.DateTimeFormat("en-US", { month: "long", day: "numeric", timeZone: tz }).format(now);
  const clock3 = new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit", timeZone: tz }).format(now);
  const x = COL2.x;
  const right = COL2.x + COL2.w;
  const out = [];
  const rule = (y2) => `<line x1="${x}" y1="${y2}" x2="${right}" y2="${y2}" stroke="${p.rule}" stroke-width="2"/>`;
  out.push(caps(weekday, x, 260, p, 44));
  out.push(`<text x="${x - 6}" y="450" font-family="${SERIF}" font-size="190" fill="${p.ink}">${esc(day)}</text>`);
  out.push(rule(530));
  const wx = data.weather;
  if (wx) {
    out.push(`<text x="${x - 10}" y="820" font-family="${SERIF}" font-size="290" fill="${p.ink}">${Math.round(wx.temperature)}\xB0</text>`);
    const tx2 = x + 540;
    out.push(`<text x="${tx2}" y="680" font-family="${SERIF}" font-style="italic" font-size="92" fill="${p.ink}">${esc(fit(wx.summary, 92, right - tx2, 0.37))}</text>`);
    const hiLo = [wx.high !== void 0 ? `High ${Math.round(wx.high)}\xB0` : "", wx.low !== void 0 ? `Low ${Math.round(wx.low)}\xB0` : ""].filter(Boolean).join("   ");
    if (hiLo) out.push(`<text x="${tx2}" y="758" font-family="${SANS}" font-weight="300" font-size="52" fill="${p.ink}">${esc(hiLo)}</text>`);
    if (wx.outlook) {
      const px = wx.outlook.length * 46 * 0.48 > right - tx2 ? Math.max(34, Math.floor((right - tx2) / (wx.outlook.length * 0.48))) : 46;
      out.push(`<text x="${tx2}" y="826" font-family="${SANS}" font-weight="300" font-size="${px}" fill="${p.muted}">${esc(fit(wx.outlook, px, right - tx2, 0.5))}</text>`);
    }
  }
  out.push(rule(890));
  let y = 890;
  const bell = data.doorbell;
  if (bell && DATA_URI.test(bell.dataUri)) {
    const top = y + 60;
    out.push(`<clipPath id="bell"><rect x="${x}" y="${top}" width="${COL2.w}" height="${DOORBELL.h}"/></clipPath>`);
    out.push(`<image x="${x}" y="${top}" width="${COL2.w}" height="${DOORBELL.h}" preserveAspectRatio="xMidYMid slice" clip-path="url(#bell)" href="${bell.dataUri}"/>`);
    out.push(`<text x="${x}" y="${top + DOORBELL.h + 56}" font-family="${SERIF}" font-style="italic" font-size="44" fill="${p.muted}">${esc(fit(bell.caption, 44, COL2.w, 0.37))}</text>`);
    y = top + DOORBELL.h + 90;
  }
  const HOUSE_RULE = 1860;
  const step = 84;
  const line = countdownLine(data.countdowns ?? [], COL2.w);
  const bottom = line ? HOUSE_RULE - 140 : HOUSE_RULE - 40;
  const room = Math.max(0, Math.floor((bottom - (y + 160)) / step) + 1);
  const events = data.events.slice(0, Math.min(4, room));
  if (events.length) {
    out.push(caps("Today", x, y + 80, p, 38));
    events.forEach((e, i) => {
      const ey = y + 160 + i * step;
      out.push(`<text x="${x}" y="${ey}" font-family="${SANS}" font-weight="300" font-size="46" fill="${p.muted}">${esc(e.when)}</text>`);
      out.push(`<text x="${x + 280}" y="${ey}" font-family="${SERIF}" font-size="72" fill="${p.ink}">${esc(fit(e.title, 72, right - x - 280, 0.37))}</text>`);
    });
  }
  if (line) out.push(`<text x="${x}" y="${HOUSE_RULE - 40}" font-family="${SERIF}" font-style="italic" font-size="56" fill="${p.ink}">${esc(line)}</text>`);
  out.push(rule(HOUSE_RULE));
  const pk = data.packages;
  const pkValue = pk ? (pk.coming ?? 0) > 0 ? `${pk.coming} coming` : (pk.delivered ?? 0) > 0 ? `${pk.delivered} delivered` : "" : "";
  const tiles = [...data.house.slice(0, pkValue ? 3 : 4), ...pkValue ? [{ label: "Packages", value: pkValue }] : []];
  const need = tiles.map((t) => Math.max(t.value.length * 92 * 0.4, t.label.length * 36 * 0.82) + 70);
  const scale = Math.min(1, COL2.w / Math.max(1, need.reduce((a, b) => a + b, 0)));
  const valuePx = Math.round(92 * Math.max(0.75, scale));
  const spare = (COL2.w - need.reduce((a, b) => a + b * scale, 0)) / Math.max(1, tiles.length);
  let tx = x;
  tiles.forEach((t, i) => {
    const colW = need[i] * scale + Math.max(0, spare);
    out.push(caps(fit(t.label, 36, colW - 20, 0.8), tx, HOUSE_RULE + 84, p, 36, "start", t.alert ? p.accent : void 0));
    out.push(`<text x="${tx - 3}" y="${HOUSE_RULE + 190}" font-family="${SERIF}" font-size="${valuePx}" fill="${t.alert ? p.accent : p.ink}">${esc(fit(t.value, valuePx, colW - 30, 0.4))}</text>`);
    tx += colW;
  });
  if (captionX >= 0) out.push(`<text x="${captionX}" y="${HEIGHT - 62}" font-family="${SERIF}" font-style="italic" font-size="52" fill="${p.muted}">Home, ${esc(clock3.toLowerCase().replace(" ", "\u2009"))}</text>`);
  return out.join("\n");
}
var DOORBELL = { h: 420 };
var DATA_URI = /^data:image\/(jpeg|png);base64,[A-Za-z0-9+/=]+$/;
var BIG_ART = { x: 100, y: 100, w: 2420, h: HEIGHT - 200 };
var BIG_COL = { x: BIG_ART.x + BIG_ART.w + 110, w: WIDTH - 110 - (BIG_ART.x + BIG_ART.w + 110) };
function leftArt(data, p) {
  const uri = data.leftArt ?? "";
  if (!DATA_URI.test(uri)) return "";
  const a = BIG_ART;
  return `<clipPath id="leftart"><rect x="${a.x}" y="${a.y}" width="${a.w}" height="${a.h}"/></clipPath>
  <image x="${a.x}" y="${a.y}" width="${a.w}" height="${a.h}" preserveAspectRatio="xMidYMid slice" clip-path="url(#leftart)" href="${uri}"/>`;
}
function countdownLine(items, width) {
  const words = (c) => c.days <= 0 ? `${c.name} today` : c.days === 1 ? `${c.name} tomorrow` : `${c.name} in ${c.days} days`;
  let out = "";
  for (const c of items.slice(0, 3)) {
    const next = out ? `${out}   \xB7   ${words(c)}` : words(c);
    if (next.length * 56 * 0.36 > width) break;
    out = next;
  }
  return out;
}
function renderSvg(data) {
  const light = lightOf(data.sun?.elevation);
  const condition2 = data.weather?.condition ?? "partlycloudy";
  const p = palette(light, condition2);
  const day = new Intl.DateTimeFormat("en-CA", { timeZone: data.timeZone }).format(new Date(data.now));
  const rand = mulberry32(hash(day));
  const withArt = DATA_URI.test(data.leftArt ?? "");
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${HEIGHT}" viewBox="0 0 ${WIDTH} ${HEIGHT}">
  <rect width="${WIDTH}" height="${HEIGHT}" fill="${p.paper}"/>
  ${withArt ? leftArt(data, p) : `<rect x="${ART.x - 34}" y="${ART.y - 34}" width="${ART.w + 68}" height="${ART.h + 68}" fill="none" stroke="${p.rule}" stroke-width="2"/>
  <g transform="translate(${ART.x} ${ART.y})">${painting(data, p, light, condition2, rand)}</g>`}
  ${withArt ? label(data, p, BIG_COL, -1) : label(data, p, COL, ART.x)}
</svg>`;
}

// src/sports.ts
var TEAMS = [
  { label: "Ohio State", league: "football/college-football", id: "194", query: "groups=80&limit=400" },
  { label: "Bengals", league: "football/nfl", id: "4" },
  { label: "Reds", league: "baseball/mlb", id: "17" },
  { label: "FC Cincinnati", league: "soccer/usa.1", id: "18267" }
];
var BIG_GOLF = [/\bmasters\b/i, /^pga championship/i, /\bu\.?s\.? open\b/i, /^the open\b|open championship/i, /\bplayers championship\b/i, /\btour championship\b/i, /\bryder cup\b/i];
var BASE = "https://site.api.espn.com/apis/site/v2/sports";
function clock2(iso, tz) {
  return new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit", timeZone: tz }).format(new Date(iso)).replace(":00", "");
}
function gameLine(scoreboard, team, tz, todayIso) {
  for (const ev of Array.isArray(scoreboard?.events) ? scoreboard.events : []) {
    const comp = ev?.competitions?.[0];
    const sides = Array.isArray(comp?.competitors) ? comp.competitors : [];
    const us = sides.find((c) => String(c?.id ?? c?.team?.id) === team.id);
    const them = sides.find((c) => c !== us);
    if (!us || !them || typeof ev.date !== "string") continue;
    if (localDay(Date.parse(ev.date), tz) !== todayIso) continue;
    const opp = String(them.team?.shortDisplayName ?? them.team?.displayName ?? "").slice(0, 30) || "opponent";
    const state = String(ev.status?.type?.state ?? comp?.status?.type?.state ?? "pre");
    const ours = Number(us.score?.displayValue ?? us.score);
    const theirs = Number(them.score?.displayValue ?? them.score);
    const sort = `1${new Date(ev.date).toISOString()}`;
    if (state === "in" && Number.isFinite(ours) && Number.isFinite(theirs)) {
      return { when: "Live", title: `${team.label} ${ours}, ${opp} ${theirs}`, sort };
    }
    if (state === "post" && Number.isFinite(ours) && Number.isFinite(theirs)) {
      const verb = ours > theirs ? "won" : ours < theirs ? "lost" : "tied";
      return { when: "Final", title: `${team.label} ${verb} ${Math.max(ours, theirs)}\u2013${Math.min(ours, theirs)}`, sort };
    }
    const where = us.homeAway === "home" ? "vs" : "at";
    return { when: clock2(ev.date, tz), title: `${team.label} ${where} ${opp}`, sort };
  }
  return null;
}
function golfLine(scoreboard, nowMs) {
  for (const ev of Array.isArray(scoreboard?.events) ? scoreboard.events : []) {
    const name = String(ev?.name ?? ev?.shortName ?? "");
    if (!BIG_GOLF.some((re) => re.test(name))) continue;
    const start = Date.parse(ev.date ?? "");
    const end = Date.parse(ev.endDate ?? "") || start + 4 * 864e5;
    if (!(start - 864e5 <= nowMs && nowMs <= end + 864e5)) continue;
    const state = String(ev.status?.type?.state ?? "pre");
    if (state === "post" && nowMs > end) continue;
    const round = Number(ev.competitions?.[0]?.status?.period ?? ev.status?.period);
    const tidy = name.replace(/\s+presented by.*$/i, "").slice(0, 40);
    return { when: "Golf", title: state === "in" && round ? `${tidy}, round ${round}` : tidy, sort: "0" };
  }
  return null;
}
async function todaysGames(nowMs, tz, fetcher = fetch) {
  const today = localDay(nowMs, tz);
  const ymd = today.replace(/-/g, "");
  const get = async (path) => {
    try {
      const res = await fetcher(`${BASE}/${path}`, { signal: AbortSignal.timeout(1e4), headers: { Accept: "application/json" } });
      return res.ok ? await res.json() : null;
    } catch {
      return null;
    }
  };
  const lines = await Promise.all([
    ...TEAMS.map(async (t) => {
      const board = await get(`${t.league}/scoreboard?dates=${ymd}${t.query ? `&${t.query}` : ""}`);
      return board ? gameLine(board, t, tz, today) : null;
    }),
    get("golf/pga/scoreboard").then((b) => b ? golfLine(b, nowMs) : null)
  ]);
  return lines.filter((l) => l !== null);
}

// src/sample.ts
var SAMPLE = {
  now: "2026-12-27T20:45:00Z",
  timeZone: "America/New_York",
  sun: { elevation: 14, azimuth: 222 },
  weather: { temperature: 41, condition: "cloudy", summary: "Mostly cloudy", high: 44, low: 33, outlook: "Rain likely after 6 PM" },
  events: [
    { when: "5:30 PM", title: "Dinner at Grandma's" },
    { when: "7:00 PM", title: "Bengals at Ravens" }
  ],
  house: [
    { label: "Doors", value: "Locked" },
    { label: "Garage", value: "Closed" },
    { label: "Inside", value: "68\xB0" },
    { label: "Lights", value: "4 on" }
  ],
  network: { todayBytes: 315e8, hourly: [0.6, 0.4, 0.3, 0.3, 0.2, 0.3, 0.9, 2.1, 2.8, 3.2, 2.6, 2.2, 2.9, 3.4, 4.1, 5.2].map((g) => g * 1e9) }
};

// src/main.ts
var here = dirname(fileURLToPath(import.meta.url));
var arg = (name) => {
  const i = process.argv.indexOf(name);
  return i > 0 ? process.argv[i + 1] : void 0;
};
function imageFile(path, maxAgeMs, now = Date.now()) {
  if (!path || !existsSync(path)) return null;
  try {
    if (maxAgeMs !== void 0 && now - statSync(path).mtimeMs > maxAgeMs) return null;
    const bytes = readFileSync(path);
    if (bytes.length < 100 || bytes.length > 12e6) return null;
    const type = bytes[0] === 255 && bytes[1] === 216 ? "image/jpeg" : bytes[0] === 137 && bytes[1] === 80 ? "image/png" : null;
    return type ? `data:${type};base64,${bytes.toString("base64")}` : null;
  } catch {
    return null;
  }
}
function countdowns(raw, now, tz) {
  let list2;
  try {
    list2 = JSON.parse(raw ?? "[]");
  } catch {
    return [];
  }
  const today = localDay(now, tz);
  const dayNum = (iso) => Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10)) / 864e5;
  return (Array.isArray(list2) ? list2 : []).map((c) => c ?? {}).filter((c) => typeof c.name === "string" && typeof c.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(c.date)).map((c) => ({ name: String(c.name).slice(0, 40), days: Math.round(dayNum(String(c.date)) - dayNum(today)) })).filter((c) => c.days >= 0).sort((a, b) => a.days - b.days);
}
var EXTRAS_TEMPLATE = `{%- set ns = namespace(door=[]) -%}
{%- for s in states.event | selectattr('entity_id', 'search', 'door|bell') -%}
{%- set ns.door = ns.door + [{'id': s.entity_id, 'state': s.state, 'type': s.attributes.get('event_type')}] -%}
{%- endfor -%}
{{ {'door': ns.door,
    'coming': states('sensor.mail_packages_in_transit'),
    'delivered': states('sensor.mail_packages_delivered')} | tojson }}`;
function cleanExtras(raw, now, tz) {
  const o = raw && typeof raw === "object" ? raw : {};
  const today = localDay(now, tz);
  const latest = { ring: 0, motion: 0 };
  for (const e of Array.isArray(o.door) ? o.door : []) {
    const r = e ?? {};
    const id = String(r.id ?? "");
    const t = Date.parse(String(r.state ?? ""));
    if (!Number.isFinite(t) || t > now || localDay(t, tz) !== today) continue;
    const kind = /ding|ring|press/.test(id) || r.type === "ding" ? "ring" : /motion/.test(id) || r.type === "motion" ? "motion" : null;
    if (kind && t > latest[kind]) latest[kind] = t;
  }
  const clock3 = (t) => new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit", timeZone: tz }).format(new Date(t)).replace(":00", "");
  const door = [];
  if (latest.ring) door.push({ when: clock3(latest.ring), title: "Doorbell rang", sort: `1${new Date(latest.ring).toISOString()}` });
  if (latest.motion) door.push({ when: clock3(latest.motion), title: "Motion at the front door", sort: `1${new Date(latest.motion).toISOString()}` });
  const n = (v) => {
    const x = Number(v);
    return Number.isFinite(x) && x >= 0 ? Math.round(x) : void 0;
  };
  const coming = n(o.coming);
  const delivered = n(o.delivered);
  return { door, packages: coming !== void 0 || delivered !== void 0 ? { coming, delivered } : void 0 };
}
async function readHouse(now) {
  const token = process.env.SUPERVISOR_TOKEN;
  if (!token) throw new Error("No Supervisor token: is homeassistant_api on in the add-on's config?");
  const ha = supervisorApi(token, fetch, process.env.FRAME_HA_API ?? "http://supervisor/core/api");
  let tz = DEFAULT_TIME_ZONE;
  try {
    const cfg = await ha("/api/config");
    if (cfg.time_zone) tz = cfg.time_zone;
  } catch {
  }
  const glance = await frameGlance(ha, new Date(now));
  const games = process.env.FRAME_SPORTS === "false" ? [] : await todaysGames(now, tz);
  let extras = { door: [], packages: void 0 };
  try {
    extras = cleanExtras(await ha("/api/template", { template: EXTRAS_TEMPLATE }), now, tz);
  } catch {
  }
  const lockSensors = (process.env.FRAME_LOCK_SENSORS ?? "").split(",").map((x) => x.trim()).filter((x) => /^binary_sensor\.[a-z0-9_]+$/.test(x));
  const data = toGlanceData(glance, void 0, now, tz, [...games, ...extras.door], lockSensors);
  if (extras.packages) data.packages = extras.packages;
  data.countdowns = countdowns(process.env.FRAME_COUNTDOWNS, now, tz);
  const art = imageFile(process.env.FRAME_LEFT_ART);
  if (art) data.leftArt = art;
  let camera = null;
  try {
    const ids = await ha("/api/template", { template: "{{ states.camera | map(attribute='entity_id') | list | tojson }}" });
    const list2 = Array.isArray(ids) ? ids.filter((x) => typeof x === "string") : typeof ids === "string" ? JSON.parse(ids) : [];
    camera = pickCamera(process.env.FRAME_CAMERA ?? "", list2);
  } catch {
    camera = null;
  }
  const grabbed = imageFile(process.env.FRAME_DOORBELL_FILE, 30 * 6e4, now);
  if (grabbed) {
    const at = statSync(process.env.FRAME_DOORBELL_FILE).mtimeMs;
    const clock3 = new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit", timeZone: tz }).format(new Date(at));
    data.doorbell = { dataUri: grabbed, caption: `Front door, ${clock3.toLowerCase().replace(" ", "\u2009")}` };
  } else if (camera) {
    const dataUri = await cameraSnapshot(token, camera, fetch, process.env.FRAME_HA_API ?? "http://supervisor/core/api");
    if (dataUri) {
      const clock3 = new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit", timeZone: tz }).format(new Date(now));
      data.doorbell = { dataUri, caption: `Front door, ${clock3.toLowerCase().replace(" ", "\u2009")}` };
    }
  }
  return { data, found: { ...found(glance, now), timeZone: tz, games: games.map((g) => g.title), camera, doorbell: Boolean(data.doorbell), frontDoor: extras.door.map((d) => `${d.when} ${d.title}`), packages: data.packages ?? null, leftArt: Boolean(data.leftArt) } };
}
async function main() {
  const out = arg("--out") ?? "/data/latest.png";
  const foundPath = arg("--found");
  const now = Date.now();
  const { data, found: f } = process.argv.includes("--sample") ? { data: { ...SAMPLE, now: new Date(now).toISOString() }, found: null } : await readHouse(now);
  const svg = renderSvg(data);
  await initWasm(readFileSync(join(here, "index_bg.wasm")));
  const fonts = ["InstrumentSerif-Regular", "InstrumentSerif-Italic", "IBMPlexSans-Light", "IBMPlexSans-Medium"].map((n) => new Uint8Array(readFileSync(join(here, "fonts", `${n}.ttf`))));
  const t0 = Date.now();
  const r = new Resvg2(svg, { font: { fontBuffers: fonts, loadSystemFonts: false, defaultFontFamily: "IBM Plex Sans" } });
  const png = r.render().asPng();
  r.free();
  writeFileSync(out + ".tmp", png);
  renameSync(out + ".tmp", out);
  if (foundPath && f) {
    writeFileSync(foundPath + ".tmp", JSON.stringify(f, null, 2));
    renameSync(foundPath + ".tmp", foundPath);
  }
  console.log(JSON.stringify({ ok: true, bytes: png.length, renderMs: Date.now() - t0, doorbell: Boolean(data.doorbell), leftArt: Boolean(data.leftArt), today: data.events.length, packages: Boolean(data.packages) }));
}
main().catch((err) => {
  console.log(JSON.stringify({ ok: false, error: err instanceof Error ? err.message.slice(0, 300) : "unknown error" }));
  process.exit(1);
});
export {
  EXTRAS_TEMPLATE,
  cleanExtras,
  countdowns
};
