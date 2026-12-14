var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __commonJS = (cb, mod) => function __require() {
  try {
    return mod || (0, cb[__getOwnPropNames(cb)[0]])((mod = { exports: {} }).exports, mod), mod.exports;
  } catch (e) {
    throw mod = 0, e;
  }
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key2 of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key2) && key2 !== except)
        __defProp(to, key2, { get: () => from[key2], enumerable: !(desc = __getOwnPropDesc(from, key2)) || desc.enumerable });
  }
  return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
  // If the importer is in node compatibility mode or this is not an ESM
  // file that has been converted to a CommonJS file using a Babel-
  // compatible transform (i.e. "__esModule" has not been set), then set
  // "default" to the CommonJS "module.exports" for node compatibility.
  isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
  mod
));

// decky-global:@decky/ui
var require_ui = __commonJS({
  "decky-global:@decky/ui"(exports, module) {
    module.exports = window.DFL;
  }
});

// decky-global:react
var require_react = __commonJS({
  "decky-global:react"(exports, module) {
    module.exports = window.SP_REACT;
  }
});

// decky-global:react/jsx-runtime
var require_jsx_runtime = __commonJS({
  "decky-global:react/jsx-runtime"(exports, module) {
    module.exports = window.SP_JSX;
  }
});

// src/vendor/qrcode.cjs
var require_qrcode = __commonJS({
  "src/vendor/qrcode.cjs"(exports, module) {
    "use strict";
    var qrcode2 = (function() {
      var qrcode3 = function(typeNumber, errorCorrectionLevel) {
        var PAD0 = 236;
        var PAD1 = 17;
        var _typeNumber = typeNumber;
        var _errorCorrectionLevel = QRErrorCorrectionLevel[errorCorrectionLevel];
        var _modules = null;
        var _moduleCount = 0;
        var _dataCache = null;
        var _dataList = [];
        var _this = {};
        var makeImpl = function(test, maskPattern) {
          _moduleCount = _typeNumber * 4 + 17;
          _modules = (function(moduleCount) {
            var modules = new Array(moduleCount);
            for (var row = 0; row < moduleCount; row += 1) {
              modules[row] = new Array(moduleCount);
              for (var col = 0; col < moduleCount; col += 1) {
                modules[row][col] = null;
              }
            }
            return modules;
          })(_moduleCount);
          setupPositionProbePattern(0, 0);
          setupPositionProbePattern(_moduleCount - 7, 0);
          setupPositionProbePattern(0, _moduleCount - 7);
          setupPositionAdjustPattern();
          setupTimingPattern();
          setupTypeInfo(test, maskPattern);
          if (_typeNumber >= 7) {
            setupTypeNumber(test);
          }
          if (_dataCache == null) {
            _dataCache = createData(_typeNumber, _errorCorrectionLevel, _dataList);
          }
          mapData(_dataCache, maskPattern);
        };
        var setupPositionProbePattern = function(row, col) {
          for (var r = -1; r <= 7; r += 1) {
            if (row + r <= -1 || _moduleCount <= row + r) continue;
            for (var c = -1; c <= 7; c += 1) {
              if (col + c <= -1 || _moduleCount <= col + c) continue;
              if (0 <= r && r <= 6 && (c == 0 || c == 6) || 0 <= c && c <= 6 && (r == 0 || r == 6) || 2 <= r && r <= 4 && 2 <= c && c <= 4) {
                _modules[row + r][col + c] = true;
              } else {
                _modules[row + r][col + c] = false;
              }
            }
          }
        };
        var getBestMaskPattern = function() {
          var minLostPoint = 0;
          var pattern = 0;
          for (var i = 0; i < 8; i += 1) {
            makeImpl(true, i);
            var lostPoint = QRUtil.getLostPoint(_this);
            if (i == 0 || minLostPoint > lostPoint) {
              minLostPoint = lostPoint;
              pattern = i;
            }
          }
          return pattern;
        };
        var setupTimingPattern = function() {
          for (var r = 8; r < _moduleCount - 8; r += 1) {
            if (_modules[r][6] != null) {
              continue;
            }
            _modules[r][6] = r % 2 == 0;
          }
          for (var c = 8; c < _moduleCount - 8; c += 1) {
            if (_modules[6][c] != null) {
              continue;
            }
            _modules[6][c] = c % 2 == 0;
          }
        };
        var setupPositionAdjustPattern = function() {
          var pos = QRUtil.getPatternPosition(_typeNumber);
          for (var i = 0; i < pos.length; i += 1) {
            for (var j = 0; j < pos.length; j += 1) {
              var row = pos[i];
              var col = pos[j];
              if (_modules[row][col] != null) {
                continue;
              }
              for (var r = -2; r <= 2; r += 1) {
                for (var c = -2; c <= 2; c += 1) {
                  if (r == -2 || r == 2 || c == -2 || c == 2 || r == 0 && c == 0) {
                    _modules[row + r][col + c] = true;
                  } else {
                    _modules[row + r][col + c] = false;
                  }
                }
              }
            }
          }
        };
        var setupTypeNumber = function(test) {
          var bits = QRUtil.getBCHTypeNumber(_typeNumber);
          for (var i = 0; i < 18; i += 1) {
            var mod = !test && (bits >> i & 1) == 1;
            _modules[Math.floor(i / 3)][i % 3 + _moduleCount - 8 - 3] = mod;
          }
          for (var i = 0; i < 18; i += 1) {
            var mod = !test && (bits >> i & 1) == 1;
            _modules[i % 3 + _moduleCount - 8 - 3][Math.floor(i / 3)] = mod;
          }
        };
        var setupTypeInfo = function(test, maskPattern) {
          var data = _errorCorrectionLevel << 3 | maskPattern;
          var bits = QRUtil.getBCHTypeInfo(data);
          for (var i = 0; i < 15; i += 1) {
            var mod = !test && (bits >> i & 1) == 1;
            if (i < 6) {
              _modules[i][8] = mod;
            } else if (i < 8) {
              _modules[i + 1][8] = mod;
            } else {
              _modules[_moduleCount - 15 + i][8] = mod;
            }
          }
          for (var i = 0; i < 15; i += 1) {
            var mod = !test && (bits >> i & 1) == 1;
            if (i < 8) {
              _modules[8][_moduleCount - i - 1] = mod;
            } else if (i < 9) {
              _modules[8][15 - i - 1 + 1] = mod;
            } else {
              _modules[8][15 - i - 1] = mod;
            }
          }
          _modules[_moduleCount - 8][8] = !test;
        };
        var mapData = function(data, maskPattern) {
          var inc = -1;
          var row = _moduleCount - 1;
          var bitIndex = 7;
          var byteIndex = 0;
          var maskFunc = QRUtil.getMaskFunction(maskPattern);
          for (var col = _moduleCount - 1; col > 0; col -= 2) {
            if (col == 6) col -= 1;
            while (true) {
              for (var c = 0; c < 2; c += 1) {
                if (_modules[row][col - c] == null) {
                  var dark = false;
                  if (byteIndex < data.length) {
                    dark = (data[byteIndex] >>> bitIndex & 1) == 1;
                  }
                  var mask = maskFunc(row, col - c);
                  if (mask) {
                    dark = !dark;
                  }
                  _modules[row][col - c] = dark;
                  bitIndex -= 1;
                  if (bitIndex == -1) {
                    byteIndex += 1;
                    bitIndex = 7;
                  }
                }
              }
              row += inc;
              if (row < 0 || _moduleCount <= row) {
                row -= inc;
                inc = -inc;
                break;
              }
            }
          }
        };
        var createBytes = function(buffer, rsBlocks) {
          var offset = 0;
          var maxDcCount = 0;
          var maxEcCount = 0;
          var dcdata = new Array(rsBlocks.length);
          var ecdata = new Array(rsBlocks.length);
          for (var r = 0; r < rsBlocks.length; r += 1) {
            var dcCount = rsBlocks[r].dataCount;
            var ecCount = rsBlocks[r].totalCount - dcCount;
            maxDcCount = Math.max(maxDcCount, dcCount);
            maxEcCount = Math.max(maxEcCount, ecCount);
            dcdata[r] = new Array(dcCount);
            for (var i = 0; i < dcdata[r].length; i += 1) {
              dcdata[r][i] = 255 & buffer.getBuffer()[i + offset];
            }
            offset += dcCount;
            var rsPoly = QRUtil.getErrorCorrectPolynomial(ecCount);
            var rawPoly = qrPolynomial(dcdata[r], rsPoly.getLength() - 1);
            var modPoly = rawPoly.mod(rsPoly);
            ecdata[r] = new Array(rsPoly.getLength() - 1);
            for (var i = 0; i < ecdata[r].length; i += 1) {
              var modIndex = i + modPoly.getLength() - ecdata[r].length;
              ecdata[r][i] = modIndex >= 0 ? modPoly.getAt(modIndex) : 0;
            }
          }
          var totalCodeCount = 0;
          for (var i = 0; i < rsBlocks.length; i += 1) {
            totalCodeCount += rsBlocks[i].totalCount;
          }
          var data = new Array(totalCodeCount);
          var index = 0;
          for (var i = 0; i < maxDcCount; i += 1) {
            for (var r = 0; r < rsBlocks.length; r += 1) {
              if (i < dcdata[r].length) {
                data[index] = dcdata[r][i];
                index += 1;
              }
            }
          }
          for (var i = 0; i < maxEcCount; i += 1) {
            for (var r = 0; r < rsBlocks.length; r += 1) {
              if (i < ecdata[r].length) {
                data[index] = ecdata[r][i];
                index += 1;
              }
            }
          }
          return data;
        };
        var createData = function(typeNumber2, errorCorrectionLevel2, dataList) {
          var rsBlocks = QRRSBlock.getRSBlocks(typeNumber2, errorCorrectionLevel2);
          var buffer = qrBitBuffer();
          for (var i = 0; i < dataList.length; i += 1) {
            var data = dataList[i];
            buffer.put(data.getMode(), 4);
            buffer.put(data.getLength(), QRUtil.getLengthInBits(data.getMode(), typeNumber2));
            data.write(buffer);
          }
          var totalDataCount = 0;
          for (var i = 0; i < rsBlocks.length; i += 1) {
            totalDataCount += rsBlocks[i].dataCount;
          }
          if (buffer.getLengthInBits() > totalDataCount * 8) {
            throw "code length overflow. (" + buffer.getLengthInBits() + ">" + totalDataCount * 8 + ")";
          }
          if (buffer.getLengthInBits() + 4 <= totalDataCount * 8) {
            buffer.put(0, 4);
          }
          while (buffer.getLengthInBits() % 8 != 0) {
            buffer.putBit(false);
          }
          while (true) {
            if (buffer.getLengthInBits() >= totalDataCount * 8) {
              break;
            }
            buffer.put(PAD0, 8);
            if (buffer.getLengthInBits() >= totalDataCount * 8) {
              break;
            }
            buffer.put(PAD1, 8);
          }
          return createBytes(buffer, rsBlocks);
        };
        _this.addData = function(data, mode) {
          mode = mode || "Byte";
          var newData = null;
          switch (mode) {
            case "Numeric":
              newData = qrNumber(data);
              break;
            case "Alphanumeric":
              newData = qrAlphaNum(data);
              break;
            case "Byte":
              newData = qr8BitByte(data);
              break;
            case "Kanji":
              newData = qrKanji(data);
              break;
            default:
              throw "mode:" + mode;
          }
          _dataList.push(newData);
          _dataCache = null;
        };
        _this.isDark = function(row, col) {
          if (row < 0 || _moduleCount <= row || col < 0 || _moduleCount <= col) {
            throw row + "," + col;
          }
          return _modules[row][col];
        };
        _this.getModuleCount = function() {
          return _moduleCount;
        };
        _this.make = function() {
          if (_typeNumber < 1) {
            var typeNumber2 = 1;
            for (; typeNumber2 < 40; typeNumber2++) {
              var rsBlocks = QRRSBlock.getRSBlocks(typeNumber2, _errorCorrectionLevel);
              var buffer = qrBitBuffer();
              for (var i = 0; i < _dataList.length; i++) {
                var data = _dataList[i];
                buffer.put(data.getMode(), 4);
                buffer.put(data.getLength(), QRUtil.getLengthInBits(data.getMode(), typeNumber2));
                data.write(buffer);
              }
              var totalDataCount = 0;
              for (var i = 0; i < rsBlocks.length; i++) {
                totalDataCount += rsBlocks[i].dataCount;
              }
              if (buffer.getLengthInBits() <= totalDataCount * 8) {
                break;
              }
            }
            _typeNumber = typeNumber2;
          }
          makeImpl(false, getBestMaskPattern());
        };
        _this.createTableTag = function(cellSize, margin) {
          cellSize = cellSize || 2;
          margin = typeof margin == "undefined" ? cellSize * 4 : margin;
          var qrHtml = "";
          qrHtml += '<table style="';
          qrHtml += " border-width: 0px; border-style: none;";
          qrHtml += " border-collapse: collapse;";
          qrHtml += " padding: 0px; margin: " + margin + "px;";
          qrHtml += '">';
          qrHtml += "<tbody>";
          for (var r = 0; r < _this.getModuleCount(); r += 1) {
            qrHtml += "<tr>";
            for (var c = 0; c < _this.getModuleCount(); c += 1) {
              qrHtml += '<td style="';
              qrHtml += " border-width: 0px; border-style: none;";
              qrHtml += " border-collapse: collapse;";
              qrHtml += " padding: 0px; margin: 0px;";
              qrHtml += " width: " + cellSize + "px;";
              qrHtml += " height: " + cellSize + "px;";
              qrHtml += " background-color: ";
              qrHtml += _this.isDark(r, c) ? "#000000" : "#ffffff";
              qrHtml += ";";
              qrHtml += '"/>';
            }
            qrHtml += "</tr>";
          }
          qrHtml += "</tbody>";
          qrHtml += "</table>";
          return qrHtml;
        };
        _this.createSvgTag = function(cellSize, margin, alt, title) {
          var opts = {};
          if (typeof arguments[0] == "object") {
            opts = arguments[0];
            cellSize = opts.cellSize;
            margin = opts.margin;
            alt = opts.alt;
            title = opts.title;
          }
          cellSize = cellSize || 2;
          margin = typeof margin == "undefined" ? cellSize * 4 : margin;
          alt = typeof alt === "string" ? { text: alt } : alt || {};
          alt.text = alt.text || null;
          alt.id = alt.text ? alt.id || "qrcode-description" : null;
          title = typeof title === "string" ? { text: title } : title || {};
          title.text = title.text || null;
          title.id = title.text ? title.id || "qrcode-title" : null;
          var size = _this.getModuleCount() * cellSize + margin * 2;
          var c, mc, r, mr, qrSvg = "", rect;
          rect = "l" + cellSize + ",0 0," + cellSize + " -" + cellSize + ",0 0,-" + cellSize + "z ";
          qrSvg += '<svg version="1.1" xmlns="http://www.w3.org/2000/svg"';
          qrSvg += !opts.scalable ? ' width="' + size + 'px" height="' + size + 'px"' : "";
          qrSvg += ' viewBox="0 0 ' + size + " " + size + '" ';
          qrSvg += ' preserveAspectRatio="xMinYMin meet"';
          qrSvg += title.text || alt.text ? ' role="img" aria-labelledby="' + escapeXml([title.id, alt.id].join(" ").trim()) + '"' : "";
          qrSvg += ">";
          qrSvg += title.text ? '<title id="' + escapeXml(title.id) + '">' + escapeXml(title.text) + "</title>" : "";
          qrSvg += alt.text ? '<description id="' + escapeXml(alt.id) + '">' + escapeXml(alt.text) + "</description>" : "";
          qrSvg += '<rect width="100%" height="100%" fill="white" cx="0" cy="0"/>';
          qrSvg += '<path d="';
          for (r = 0; r < _this.getModuleCount(); r += 1) {
            mr = r * cellSize + margin;
            for (c = 0; c < _this.getModuleCount(); c += 1) {
              if (_this.isDark(r, c)) {
                mc = c * cellSize + margin;
                qrSvg += "M" + mc + "," + mr + rect;
              }
            }
          }
          qrSvg += '" stroke="transparent" fill="black"/>';
          qrSvg += "</svg>";
          return qrSvg;
        };
        _this.createDataURL = function(cellSize, margin) {
          cellSize = cellSize || 2;
          margin = typeof margin == "undefined" ? cellSize * 4 : margin;
          var size = _this.getModuleCount() * cellSize + margin * 2;
          var min = margin;
          var max = size - margin;
          return createDataURL(size, size, function(x, y) {
            if (min <= x && x < max && min <= y && y < max) {
              var c = Math.floor((x - min) / cellSize);
              var r = Math.floor((y - min) / cellSize);
              return _this.isDark(r, c) ? 0 : 1;
            } else {
              return 1;
            }
          });
        };
        _this.createImgTag = function(cellSize, margin, alt) {
          cellSize = cellSize || 2;
          margin = typeof margin == "undefined" ? cellSize * 4 : margin;
          var size = _this.getModuleCount() * cellSize + margin * 2;
          var img = "";
          img += "<img";
          img += ' src="';
          img += _this.createDataURL(cellSize, margin);
          img += '"';
          img += ' width="';
          img += size;
          img += '"';
          img += ' height="';
          img += size;
          img += '"';
          if (alt) {
            img += ' alt="';
            img += escapeXml(alt);
            img += '"';
          }
          img += "/>";
          return img;
        };
        var escapeXml = function(s) {
          var escaped = "";
          for (var i = 0; i < s.length; i += 1) {
            var c = s.charAt(i);
            switch (c) {
              case "<":
                escaped += "&lt;";
                break;
              case ">":
                escaped += "&gt;";
                break;
              case "&":
                escaped += "&amp;";
                break;
              case '"':
                escaped += "&quot;";
                break;
              default:
                escaped += c;
                break;
            }
          }
          return escaped;
        };
        var _createHalfASCII = function(margin) {
          var cellSize = 1;
          margin = typeof margin == "undefined" ? cellSize * 2 : margin;
          var size = _this.getModuleCount() * cellSize + margin * 2;
          var min = margin;
          var max = size - margin;
          var y, x, r1, r2, p;
          var blocks = {
            "\u2588\u2588": "\u2588",
            "\u2588 ": "\u2580",
            " \u2588": "\u2584",
            "  ": " "
          };
          var blocksLastLineNoMargin = {
            "\u2588\u2588": "\u2580",
            "\u2588 ": "\u2580",
            " \u2588": " ",
            "  ": " "
          };
          var ascii = "";
          for (y = 0; y < size; y += 2) {
            r1 = Math.floor((y - min) / cellSize);
            r2 = Math.floor((y + 1 - min) / cellSize);
            for (x = 0; x < size; x += 1) {
              p = "\u2588";
              if (min <= x && x < max && min <= y && y < max && _this.isDark(r1, Math.floor((x - min) / cellSize))) {
                p = " ";
              }
              if (min <= x && x < max && min <= y + 1 && y + 1 < max && _this.isDark(r2, Math.floor((x - min) / cellSize))) {
                p += " ";
              } else {
                p += "\u2588";
              }
              ascii += margin < 1 && y + 1 >= max ? blocksLastLineNoMargin[p] : blocks[p];
            }
            ascii += "\n";
          }
          if (size % 2 && margin > 0) {
            return ascii.substring(0, ascii.length - size - 1) + Array(size + 1).join("\u2580");
          }
          return ascii.substring(0, ascii.length - 1);
        };
        _this.createASCII = function(cellSize, margin) {
          cellSize = cellSize || 1;
          if (cellSize < 2) {
            return _createHalfASCII(margin);
          }
          cellSize -= 1;
          margin = typeof margin == "undefined" ? cellSize * 2 : margin;
          var size = _this.getModuleCount() * cellSize + margin * 2;
          var min = margin;
          var max = size - margin;
          var y, x, r, p;
          var white = Array(cellSize + 1).join("\u2588\u2588");
          var black = Array(cellSize + 1).join("  ");
          var ascii = "";
          var line = "";
          for (y = 0; y < size; y += 1) {
            r = Math.floor((y - min) / cellSize);
            line = "";
            for (x = 0; x < size; x += 1) {
              p = 1;
              if (min <= x && x < max && min <= y && y < max && _this.isDark(r, Math.floor((x - min) / cellSize))) {
                p = 0;
              }
              line += p ? white : black;
            }
            for (r = 0; r < cellSize; r += 1) {
              ascii += line + "\n";
            }
          }
          return ascii.substring(0, ascii.length - 1);
        };
        _this.renderTo2dContext = function(context, cellSize) {
          cellSize = cellSize || 2;
          var length = _this.getModuleCount();
          for (var row = 0; row < length; row++) {
            for (var col = 0; col < length; col++) {
              context.fillStyle = _this.isDark(row, col) ? "black" : "white";
              context.fillRect(row * cellSize, col * cellSize, cellSize, cellSize);
            }
          }
        };
        return _this;
      };
      qrcode3.stringToBytesFuncs = {
        "default": function(s) {
          var bytes = [];
          for (var i = 0; i < s.length; i += 1) {
            var c = s.charCodeAt(i);
            bytes.push(c & 255);
          }
          return bytes;
        }
      };
      qrcode3.stringToBytes = qrcode3.stringToBytesFuncs["default"];
      qrcode3.createStringToBytes = function(unicodeData, numChars) {
        var unicodeMap = (function() {
          var bin = base64DecodeInputStream(unicodeData);
          var read = function() {
            var b = bin.read();
            if (b == -1) throw "eof";
            return b;
          };
          var count = 0;
          var unicodeMap2 = {};
          while (true) {
            var b0 = bin.read();
            if (b0 == -1) break;
            var b1 = read();
            var b2 = read();
            var b3 = read();
            var k = String.fromCharCode(b0 << 8 | b1);
            var v = b2 << 8 | b3;
            unicodeMap2[k] = v;
            count += 1;
          }
          if (count != numChars) {
            throw count + " != " + numChars;
          }
          return unicodeMap2;
        })();
        var unknownChar = "?".charCodeAt(0);
        return function(s) {
          var bytes = [];
          for (var i = 0; i < s.length; i += 1) {
            var c = s.charCodeAt(i);
            if (c < 128) {
              bytes.push(c);
            } else {
              var b = unicodeMap[s.charAt(i)];
              if (typeof b == "number") {
                if ((b & 255) == b) {
                  bytes.push(b);
                } else {
                  bytes.push(b >>> 8);
                  bytes.push(b & 255);
                }
              } else {
                bytes.push(unknownChar);
              }
            }
          }
          return bytes;
        };
      };
      var QRMode = {
        MODE_NUMBER: 1 << 0,
        MODE_ALPHA_NUM: 1 << 1,
        MODE_8BIT_BYTE: 1 << 2,
        MODE_KANJI: 1 << 3
      };
      var QRErrorCorrectionLevel = {
        L: 1,
        M: 0,
        Q: 3,
        H: 2
      };
      var QRMaskPattern = {
        PATTERN000: 0,
        PATTERN001: 1,
        PATTERN010: 2,
        PATTERN011: 3,
        PATTERN100: 4,
        PATTERN101: 5,
        PATTERN110: 6,
        PATTERN111: 7
      };
      var QRUtil = (function() {
        var PATTERN_POSITION_TABLE = [
          [],
          [6, 18],
          [6, 22],
          [6, 26],
          [6, 30],
          [6, 34],
          [6, 22, 38],
          [6, 24, 42],
          [6, 26, 46],
          [6, 28, 50],
          [6, 30, 54],
          [6, 32, 58],
          [6, 34, 62],
          [6, 26, 46, 66],
          [6, 26, 48, 70],
          [6, 26, 50, 74],
          [6, 30, 54, 78],
          [6, 30, 56, 82],
          [6, 30, 58, 86],
          [6, 34, 62, 90],
          [6, 28, 50, 72, 94],
          [6, 26, 50, 74, 98],
          [6, 30, 54, 78, 102],
          [6, 28, 54, 80, 106],
          [6, 32, 58, 84, 110],
          [6, 30, 58, 86, 114],
          [6, 34, 62, 90, 118],
          [6, 26, 50, 74, 98, 122],
          [6, 30, 54, 78, 102, 126],
          [6, 26, 52, 78, 104, 130],
          [6, 30, 56, 82, 108, 134],
          [6, 34, 60, 86, 112, 138],
          [6, 30, 58, 86, 114, 142],
          [6, 34, 62, 90, 118, 146],
          [6, 30, 54, 78, 102, 126, 150],
          [6, 24, 50, 76, 102, 128, 154],
          [6, 28, 54, 80, 106, 132, 158],
          [6, 32, 58, 84, 110, 136, 162],
          [6, 26, 54, 82, 110, 138, 166],
          [6, 30, 58, 86, 114, 142, 170]
        ];
        var G15 = 1 << 10 | 1 << 8 | 1 << 5 | 1 << 4 | 1 << 2 | 1 << 1 | 1 << 0;
        var G18 = 1 << 12 | 1 << 11 | 1 << 10 | 1 << 9 | 1 << 8 | 1 << 5 | 1 << 2 | 1 << 0;
        var G15_MASK = 1 << 14 | 1 << 12 | 1 << 10 | 1 << 4 | 1 << 1;
        var _this = {};
        var getBCHDigit = function(data) {
          var digit = 0;
          while (data != 0) {
            digit += 1;
            data >>>= 1;
          }
          return digit;
        };
        _this.getBCHTypeInfo = function(data) {
          var d = data << 10;
          while (getBCHDigit(d) - getBCHDigit(G15) >= 0) {
            d ^= G15 << getBCHDigit(d) - getBCHDigit(G15);
          }
          return (data << 10 | d) ^ G15_MASK;
        };
        _this.getBCHTypeNumber = function(data) {
          var d = data << 12;
          while (getBCHDigit(d) - getBCHDigit(G18) >= 0) {
            d ^= G18 << getBCHDigit(d) - getBCHDigit(G18);
          }
          return data << 12 | d;
        };
        _this.getPatternPosition = function(typeNumber) {
          return PATTERN_POSITION_TABLE[typeNumber - 1];
        };
        _this.getMaskFunction = function(maskPattern) {
          switch (maskPattern) {
            case QRMaskPattern.PATTERN000:
              return function(i, j) {
                return (i + j) % 2 == 0;
              };
            case QRMaskPattern.PATTERN001:
              return function(i, j) {
                return i % 2 == 0;
              };
            case QRMaskPattern.PATTERN010:
              return function(i, j) {
                return j % 3 == 0;
              };
            case QRMaskPattern.PATTERN011:
              return function(i, j) {
                return (i + j) % 3 == 0;
              };
            case QRMaskPattern.PATTERN100:
              return function(i, j) {
                return (Math.floor(i / 2) + Math.floor(j / 3)) % 2 == 0;
              };
            case QRMaskPattern.PATTERN101:
              return function(i, j) {
                return i * j % 2 + i * j % 3 == 0;
              };
            case QRMaskPattern.PATTERN110:
              return function(i, j) {
                return (i * j % 2 + i * j % 3) % 2 == 0;
              };
            case QRMaskPattern.PATTERN111:
              return function(i, j) {
                return (i * j % 3 + (i + j) % 2) % 2 == 0;
              };
            default:
              throw "bad maskPattern:" + maskPattern;
          }
        };
        _this.getErrorCorrectPolynomial = function(errorCorrectLength) {
          var a = qrPolynomial([1], 0);
          for (var i = 0; i < errorCorrectLength; i += 1) {
            a = a.multiply(qrPolynomial([1, QRMath.gexp(i)], 0));
          }
          return a;
        };
        _this.getLengthInBits = function(mode, type) {
          if (1 <= type && type < 10) {
            switch (mode) {
              case QRMode.MODE_NUMBER:
                return 10;
              case QRMode.MODE_ALPHA_NUM:
                return 9;
              case QRMode.MODE_8BIT_BYTE:
                return 8;
              case QRMode.MODE_KANJI:
                return 8;
              default:
                throw "mode:" + mode;
            }
          } else if (type < 27) {
            switch (mode) {
              case QRMode.MODE_NUMBER:
                return 12;
              case QRMode.MODE_ALPHA_NUM:
                return 11;
              case QRMode.MODE_8BIT_BYTE:
                return 16;
              case QRMode.MODE_KANJI:
                return 10;
              default:
                throw "mode:" + mode;
            }
          } else if (type < 41) {
            switch (mode) {
              case QRMode.MODE_NUMBER:
                return 14;
              case QRMode.MODE_ALPHA_NUM:
                return 13;
              case QRMode.MODE_8BIT_BYTE:
                return 16;
              case QRMode.MODE_KANJI:
                return 12;
              default:
                throw "mode:" + mode;
            }
          } else {
            throw "type:" + type;
          }
        };
        _this.getLostPoint = function(qrcode4) {
          var moduleCount = qrcode4.getModuleCount();
          var lostPoint = 0;
          for (var row = 0; row < moduleCount; row += 1) {
            for (var col = 0; col < moduleCount; col += 1) {
              var sameCount = 0;
              var dark = qrcode4.isDark(row, col);
              for (var r = -1; r <= 1; r += 1) {
                if (row + r < 0 || moduleCount <= row + r) {
                  continue;
                }
                for (var c = -1; c <= 1; c += 1) {
                  if (col + c < 0 || moduleCount <= col + c) {
                    continue;
                  }
                  if (r == 0 && c == 0) {
                    continue;
                  }
                  if (dark == qrcode4.isDark(row + r, col + c)) {
                    sameCount += 1;
                  }
                }
              }
              if (sameCount > 5) {
                lostPoint += 3 + sameCount - 5;
              }
            }
          }
          ;
          for (var row = 0; row < moduleCount - 1; row += 1) {
            for (var col = 0; col < moduleCount - 1; col += 1) {
              var count = 0;
              if (qrcode4.isDark(row, col)) count += 1;
              if (qrcode4.isDark(row + 1, col)) count += 1;
              if (qrcode4.isDark(row, col + 1)) count += 1;
              if (qrcode4.isDark(row + 1, col + 1)) count += 1;
              if (count == 0 || count == 4) {
                lostPoint += 3;
              }
            }
          }
          for (var row = 0; row < moduleCount; row += 1) {
            for (var col = 0; col < moduleCount - 6; col += 1) {
              if (qrcode4.isDark(row, col) && !qrcode4.isDark(row, col + 1) && qrcode4.isDark(row, col + 2) && qrcode4.isDark(row, col + 3) && qrcode4.isDark(row, col + 4) && !qrcode4.isDark(row, col + 5) && qrcode4.isDark(row, col + 6)) {
                lostPoint += 40;
              }
            }
          }
          for (var col = 0; col < moduleCount; col += 1) {
            for (var row = 0; row < moduleCount - 6; row += 1) {
              if (qrcode4.isDark(row, col) && !qrcode4.isDark(row + 1, col) && qrcode4.isDark(row + 2, col) && qrcode4.isDark(row + 3, col) && qrcode4.isDark(row + 4, col) && !qrcode4.isDark(row + 5, col) && qrcode4.isDark(row + 6, col)) {
                lostPoint += 40;
              }
            }
          }
          var darkCount = 0;
          for (var col = 0; col < moduleCount; col += 1) {
            for (var row = 0; row < moduleCount; row += 1) {
              if (qrcode4.isDark(row, col)) {
                darkCount += 1;
              }
            }
          }
          var ratio = Math.abs(100 * darkCount / moduleCount / moduleCount - 50) / 5;
          lostPoint += ratio * 10;
          return lostPoint;
        };
        return _this;
      })();
      var QRMath = (function() {
        var EXP_TABLE = new Array(256);
        var LOG_TABLE = new Array(256);
        for (var i = 0; i < 8; i += 1) {
          EXP_TABLE[i] = 1 << i;
        }
        for (var i = 8; i < 256; i += 1) {
          EXP_TABLE[i] = EXP_TABLE[i - 4] ^ EXP_TABLE[i - 5] ^ EXP_TABLE[i - 6] ^ EXP_TABLE[i - 8];
        }
        for (var i = 0; i < 255; i += 1) {
          LOG_TABLE[EXP_TABLE[i]] = i;
        }
        var _this = {};
        _this.glog = function(n) {
          if (n < 1) {
            throw "glog(" + n + ")";
          }
          return LOG_TABLE[n];
        };
        _this.gexp = function(n) {
          while (n < 0) {
            n += 255;
          }
          while (n >= 256) {
            n -= 255;
          }
          return EXP_TABLE[n];
        };
        return _this;
      })();
      function qrPolynomial(num, shift) {
        if (typeof num.length == "undefined") {
          throw num.length + "/" + shift;
        }
        var _num = (function() {
          var offset = 0;
          while (offset < num.length && num[offset] == 0) {
            offset += 1;
          }
          var _num2 = new Array(num.length - offset + shift);
          for (var i = 0; i < num.length - offset; i += 1) {
            _num2[i] = num[i + offset];
          }
          return _num2;
        })();
        var _this = {};
        _this.getAt = function(index) {
          return _num[index];
        };
        _this.getLength = function() {
          return _num.length;
        };
        _this.multiply = function(e) {
          var num2 = new Array(_this.getLength() + e.getLength() - 1);
          for (var i = 0; i < _this.getLength(); i += 1) {
            for (var j = 0; j < e.getLength(); j += 1) {
              num2[i + j] ^= QRMath.gexp(QRMath.glog(_this.getAt(i)) + QRMath.glog(e.getAt(j)));
            }
          }
          return qrPolynomial(num2, 0);
        };
        _this.mod = function(e) {
          if (_this.getLength() - e.getLength() < 0) {
            return _this;
          }
          var ratio = QRMath.glog(_this.getAt(0)) - QRMath.glog(e.getAt(0));
          var num2 = new Array(_this.getLength());
          for (var i = 0; i < _this.getLength(); i += 1) {
            num2[i] = _this.getAt(i);
          }
          for (var i = 0; i < e.getLength(); i += 1) {
            num2[i] ^= QRMath.gexp(QRMath.glog(e.getAt(i)) + ratio);
          }
          return qrPolynomial(num2, 0).mod(e);
        };
        return _this;
      }
      ;
      var QRRSBlock = (function() {
        var RS_BLOCK_TABLE = [
          // L
          // M
          // Q
          // H
          // 1
          [1, 26, 19],
          [1, 26, 16],
          [1, 26, 13],
          [1, 26, 9],
          // 2
          [1, 44, 34],
          [1, 44, 28],
          [1, 44, 22],
          [1, 44, 16],
          // 3
          [1, 70, 55],
          [1, 70, 44],
          [2, 35, 17],
          [2, 35, 13],
          // 4
          [1, 100, 80],
          [2, 50, 32],
          [2, 50, 24],
          [4, 25, 9],
          // 5
          [1, 134, 108],
          [2, 67, 43],
          [2, 33, 15, 2, 34, 16],
          [2, 33, 11, 2, 34, 12],
          // 6
          [2, 86, 68],
          [4, 43, 27],
          [4, 43, 19],
          [4, 43, 15],
          // 7
          [2, 98, 78],
          [4, 49, 31],
          [2, 32, 14, 4, 33, 15],
          [4, 39, 13, 1, 40, 14],
          // 8
          [2, 121, 97],
          [2, 60, 38, 2, 61, 39],
          [4, 40, 18, 2, 41, 19],
          [4, 40, 14, 2, 41, 15],
          // 9
          [2, 146, 116],
          [3, 58, 36, 2, 59, 37],
          [4, 36, 16, 4, 37, 17],
          [4, 36, 12, 4, 37, 13],
          // 10
          [2, 86, 68, 2, 87, 69],
          [4, 69, 43, 1, 70, 44],
          [6, 43, 19, 2, 44, 20],
          [6, 43, 15, 2, 44, 16],
          // 11
          [4, 101, 81],
          [1, 80, 50, 4, 81, 51],
          [4, 50, 22, 4, 51, 23],
          [3, 36, 12, 8, 37, 13],
          // 12
          [2, 116, 92, 2, 117, 93],
          [6, 58, 36, 2, 59, 37],
          [4, 46, 20, 6, 47, 21],
          [7, 42, 14, 4, 43, 15],
          // 13
          [4, 133, 107],
          [8, 59, 37, 1, 60, 38],
          [8, 44, 20, 4, 45, 21],
          [12, 33, 11, 4, 34, 12],
          // 14
          [3, 145, 115, 1, 146, 116],
          [4, 64, 40, 5, 65, 41],
          [11, 36, 16, 5, 37, 17],
          [11, 36, 12, 5, 37, 13],
          // 15
          [5, 109, 87, 1, 110, 88],
          [5, 65, 41, 5, 66, 42],
          [5, 54, 24, 7, 55, 25],
          [11, 36, 12, 7, 37, 13],
          // 16
          [5, 122, 98, 1, 123, 99],
          [7, 73, 45, 3, 74, 46],
          [15, 43, 19, 2, 44, 20],
          [3, 45, 15, 13, 46, 16],
          // 17
          [1, 135, 107, 5, 136, 108],
          [10, 74, 46, 1, 75, 47],
          [1, 50, 22, 15, 51, 23],
          [2, 42, 14, 17, 43, 15],
          // 18
          [5, 150, 120, 1, 151, 121],
          [9, 69, 43, 4, 70, 44],
          [17, 50, 22, 1, 51, 23],
          [2, 42, 14, 19, 43, 15],
          // 19
          [3, 141, 113, 4, 142, 114],
          [3, 70, 44, 11, 71, 45],
          [17, 47, 21, 4, 48, 22],
          [9, 39, 13, 16, 40, 14],
          // 20
          [3, 135, 107, 5, 136, 108],
          [3, 67, 41, 13, 68, 42],
          [15, 54, 24, 5, 55, 25],
          [15, 43, 15, 10, 44, 16],
          // 21
          [4, 144, 116, 4, 145, 117],
          [17, 68, 42],
          [17, 50, 22, 6, 51, 23],
          [19, 46, 16, 6, 47, 17],
          // 22
          [2, 139, 111, 7, 140, 112],
          [17, 74, 46],
          [7, 54, 24, 16, 55, 25],
          [34, 37, 13],
          // 23
          [4, 151, 121, 5, 152, 122],
          [4, 75, 47, 14, 76, 48],
          [11, 54, 24, 14, 55, 25],
          [16, 45, 15, 14, 46, 16],
          // 24
          [6, 147, 117, 4, 148, 118],
          [6, 73, 45, 14, 74, 46],
          [11, 54, 24, 16, 55, 25],
          [30, 46, 16, 2, 47, 17],
          // 25
          [8, 132, 106, 4, 133, 107],
          [8, 75, 47, 13, 76, 48],
          [7, 54, 24, 22, 55, 25],
          [22, 45, 15, 13, 46, 16],
          // 26
          [10, 142, 114, 2, 143, 115],
          [19, 74, 46, 4, 75, 47],
          [28, 50, 22, 6, 51, 23],
          [33, 46, 16, 4, 47, 17],
          // 27
          [8, 152, 122, 4, 153, 123],
          [22, 73, 45, 3, 74, 46],
          [8, 53, 23, 26, 54, 24],
          [12, 45, 15, 28, 46, 16],
          // 28
          [3, 147, 117, 10, 148, 118],
          [3, 73, 45, 23, 74, 46],
          [4, 54, 24, 31, 55, 25],
          [11, 45, 15, 31, 46, 16],
          // 29
          [7, 146, 116, 7, 147, 117],
          [21, 73, 45, 7, 74, 46],
          [1, 53, 23, 37, 54, 24],
          [19, 45, 15, 26, 46, 16],
          // 30
          [5, 145, 115, 10, 146, 116],
          [19, 75, 47, 10, 76, 48],
          [15, 54, 24, 25, 55, 25],
          [23, 45, 15, 25, 46, 16],
          // 31
          [13, 145, 115, 3, 146, 116],
          [2, 74, 46, 29, 75, 47],
          [42, 54, 24, 1, 55, 25],
          [23, 45, 15, 28, 46, 16],
          // 32
          [17, 145, 115],
          [10, 74, 46, 23, 75, 47],
          [10, 54, 24, 35, 55, 25],
          [19, 45, 15, 35, 46, 16],
          // 33
          [17, 145, 115, 1, 146, 116],
          [14, 74, 46, 21, 75, 47],
          [29, 54, 24, 19, 55, 25],
          [11, 45, 15, 46, 46, 16],
          // 34
          [13, 145, 115, 6, 146, 116],
          [14, 74, 46, 23, 75, 47],
          [44, 54, 24, 7, 55, 25],
          [59, 46, 16, 1, 47, 17],
          // 35
          [12, 151, 121, 7, 152, 122],
          [12, 75, 47, 26, 76, 48],
          [39, 54, 24, 14, 55, 25],
          [22, 45, 15, 41, 46, 16],
          // 36
          [6, 151, 121, 14, 152, 122],
          [6, 75, 47, 34, 76, 48],
          [46, 54, 24, 10, 55, 25],
          [2, 45, 15, 64, 46, 16],
          // 37
          [17, 152, 122, 4, 153, 123],
          [29, 74, 46, 14, 75, 47],
          [49, 54, 24, 10, 55, 25],
          [24, 45, 15, 46, 46, 16],
          // 38
          [4, 152, 122, 18, 153, 123],
          [13, 74, 46, 32, 75, 47],
          [48, 54, 24, 14, 55, 25],
          [42, 45, 15, 32, 46, 16],
          // 39
          [20, 147, 117, 4, 148, 118],
          [40, 75, 47, 7, 76, 48],
          [43, 54, 24, 22, 55, 25],
          [10, 45, 15, 67, 46, 16],
          // 40
          [19, 148, 118, 6, 149, 119],
          [18, 75, 47, 31, 76, 48],
          [34, 54, 24, 34, 55, 25],
          [20, 45, 15, 61, 46, 16]
        ];
        var qrRSBlock = function(totalCount, dataCount) {
          var _this2 = {};
          _this2.totalCount = totalCount;
          _this2.dataCount = dataCount;
          return _this2;
        };
        var _this = {};
        var getRsBlockTable = function(typeNumber, errorCorrectionLevel) {
          switch (errorCorrectionLevel) {
            case QRErrorCorrectionLevel.L:
              return RS_BLOCK_TABLE[(typeNumber - 1) * 4 + 0];
            case QRErrorCorrectionLevel.M:
              return RS_BLOCK_TABLE[(typeNumber - 1) * 4 + 1];
            case QRErrorCorrectionLevel.Q:
              return RS_BLOCK_TABLE[(typeNumber - 1) * 4 + 2];
            case QRErrorCorrectionLevel.H:
              return RS_BLOCK_TABLE[(typeNumber - 1) * 4 + 3];
            default:
              return void 0;
          }
        };
        _this.getRSBlocks = function(typeNumber, errorCorrectionLevel) {
          var rsBlock = getRsBlockTable(typeNumber, errorCorrectionLevel);
          if (typeof rsBlock == "undefined") {
            throw "bad rs block @ typeNumber:" + typeNumber + "/errorCorrectionLevel:" + errorCorrectionLevel;
          }
          var length = rsBlock.length / 3;
          var list = [];
          for (var i = 0; i < length; i += 1) {
            var count = rsBlock[i * 3 + 0];
            var totalCount = rsBlock[i * 3 + 1];
            var dataCount = rsBlock[i * 3 + 2];
            for (var j = 0; j < count; j += 1) {
              list.push(qrRSBlock(totalCount, dataCount));
            }
          }
          return list;
        };
        return _this;
      })();
      var qrBitBuffer = function() {
        var _buffer = [];
        var _length = 0;
        var _this = {};
        _this.getBuffer = function() {
          return _buffer;
        };
        _this.getAt = function(index) {
          var bufIndex = Math.floor(index / 8);
          return (_buffer[bufIndex] >>> 7 - index % 8 & 1) == 1;
        };
        _this.put = function(num, length) {
          for (var i = 0; i < length; i += 1) {
            _this.putBit((num >>> length - i - 1 & 1) == 1);
          }
        };
        _this.getLengthInBits = function() {
          return _length;
        };
        _this.putBit = function(bit2) {
          var bufIndex = Math.floor(_length / 8);
          if (_buffer.length <= bufIndex) {
            _buffer.push(0);
          }
          if (bit2) {
            _buffer[bufIndex] |= 128 >>> _length % 8;
          }
          _length += 1;
        };
        return _this;
      };
      var qrNumber = function(data) {
        var _mode = QRMode.MODE_NUMBER;
        var _data = data;
        var _this = {};
        _this.getMode = function() {
          return _mode;
        };
        _this.getLength = function(buffer) {
          return _data.length;
        };
        _this.write = function(buffer) {
          var data2 = _data;
          var i = 0;
          while (i + 2 < data2.length) {
            buffer.put(strToNum(data2.substring(i, i + 3)), 10);
            i += 3;
          }
          if (i < data2.length) {
            if (data2.length - i == 1) {
              buffer.put(strToNum(data2.substring(i, i + 1)), 4);
            } else if (data2.length - i == 2) {
              buffer.put(strToNum(data2.substring(i, i + 2)), 7);
            }
          }
        };
        var strToNum = function(s) {
          var num = 0;
          for (var i = 0; i < s.length; i += 1) {
            num = num * 10 + chatToNum(s.charAt(i));
          }
          return num;
        };
        var chatToNum = function(c) {
          if ("0" <= c && c <= "9") {
            return c.charCodeAt(0) - "0".charCodeAt(0);
          }
          throw "illegal char :" + c;
        };
        return _this;
      };
      var qrAlphaNum = function(data) {
        var _mode = QRMode.MODE_ALPHA_NUM;
        var _data = data;
        var _this = {};
        _this.getMode = function() {
          return _mode;
        };
        _this.getLength = function(buffer) {
          return _data.length;
        };
        _this.write = function(buffer) {
          var s = _data;
          var i = 0;
          while (i + 1 < s.length) {
            buffer.put(
              getCode(s.charAt(i)) * 45 + getCode(s.charAt(i + 1)),
              11
            );
            i += 2;
          }
          if (i < s.length) {
            buffer.put(getCode(s.charAt(i)), 6);
          }
        };
        var getCode = function(c) {
          if ("0" <= c && c <= "9") {
            return c.charCodeAt(0) - "0".charCodeAt(0);
          } else if ("A" <= c && c <= "Z") {
            return c.charCodeAt(0) - "A".charCodeAt(0) + 10;
          } else {
            switch (c) {
              case " ":
                return 36;
              case "$":
                return 37;
              case "%":
                return 38;
              case "*":
                return 39;
              case "+":
                return 40;
              case "-":
                return 41;
              case ".":
                return 42;
              case "/":
                return 43;
              case ":":
                return 44;
              default:
                throw "illegal char :" + c;
            }
          }
        };
        return _this;
      };
      var qr8BitByte = function(data) {
        var _mode = QRMode.MODE_8BIT_BYTE;
        var _data = data;
        var _bytes = qrcode3.stringToBytes(data);
        var _this = {};
        _this.getMode = function() {
          return _mode;
        };
        _this.getLength = function(buffer) {
          return _bytes.length;
        };
        _this.write = function(buffer) {
          for (var i = 0; i < _bytes.length; i += 1) {
            buffer.put(_bytes[i], 8);
          }
        };
        return _this;
      };
      var qrKanji = function(data) {
        var _mode = QRMode.MODE_KANJI;
        var _data = data;
        var stringToBytes = qrcode3.stringToBytesFuncs["SJIS"];
        if (!stringToBytes) {
          throw "sjis not supported.";
        }
        !(function(c, code) {
          var test = stringToBytes(c);
          if (test.length != 2 || (test[0] << 8 | test[1]) != code) {
            throw "sjis not supported.";
          }
        })("\u53CB", 38726);
        var _bytes = stringToBytes(data);
        var _this = {};
        _this.getMode = function() {
          return _mode;
        };
        _this.getLength = function(buffer) {
          return ~~(_bytes.length / 2);
        };
        _this.write = function(buffer) {
          var data2 = _bytes;
          var i = 0;
          while (i + 1 < data2.length) {
            var c = (255 & data2[i]) << 8 | 255 & data2[i + 1];
            if (33088 <= c && c <= 40956) {
              c -= 33088;
            } else if (57408 <= c && c <= 60351) {
              c -= 49472;
            } else {
              throw "illegal char at " + (i + 1) + "/" + c;
            }
            c = (c >>> 8 & 255) * 192 + (c & 255);
            buffer.put(c, 13);
            i += 2;
          }
          if (i < data2.length) {
            throw "illegal char at " + (i + 1);
          }
        };
        return _this;
      };
      var byteArrayOutputStream = function() {
        var _bytes = [];
        var _this = {};
        _this.writeByte = function(b) {
          _bytes.push(b & 255);
        };
        _this.writeShort = function(i) {
          _this.writeByte(i);
          _this.writeByte(i >>> 8);
        };
        _this.writeBytes = function(b, off, len) {
          off = off || 0;
          len = len || b.length;
          for (var i = 0; i < len; i += 1) {
            _this.writeByte(b[i + off]);
          }
        };
        _this.writeString = function(s) {
          for (var i = 0; i < s.length; i += 1) {
            _this.writeByte(s.charCodeAt(i));
          }
        };
        _this.toByteArray = function() {
          return _bytes;
        };
        _this.toString = function() {
          var s = "";
          s += "[";
          for (var i = 0; i < _bytes.length; i += 1) {
            if (i > 0) {
              s += ",";
            }
            s += _bytes[i];
          }
          s += "]";
          return s;
        };
        return _this;
      };
      var base64EncodeOutputStream = function() {
        var _buffer = 0;
        var _buflen = 0;
        var _length = 0;
        var _base64 = "";
        var _this = {};
        var writeEncoded = function(b) {
          _base64 += String.fromCharCode(encode(b & 63));
        };
        var encode = function(n) {
          if (n < 0) {
          } else if (n < 26) {
            return 65 + n;
          } else if (n < 52) {
            return 97 + (n - 26);
          } else if (n < 62) {
            return 48 + (n - 52);
          } else if (n == 62) {
            return 43;
          } else if (n == 63) {
            return 47;
          }
          throw "n:" + n;
        };
        _this.writeByte = function(n) {
          _buffer = _buffer << 8 | n & 255;
          _buflen += 8;
          _length += 1;
          while (_buflen >= 6) {
            writeEncoded(_buffer >>> _buflen - 6);
            _buflen -= 6;
          }
        };
        _this.flush = function() {
          if (_buflen > 0) {
            writeEncoded(_buffer << 6 - _buflen);
            _buffer = 0;
            _buflen = 0;
          }
          if (_length % 3 != 0) {
            var padlen = 3 - _length % 3;
            for (var i = 0; i < padlen; i += 1) {
              _base64 += "=";
            }
          }
        };
        _this.toString = function() {
          return _base64;
        };
        return _this;
      };
      var base64DecodeInputStream = function(str) {
        var _str = str;
        var _pos = 0;
        var _buffer = 0;
        var _buflen = 0;
        var _this = {};
        _this.read = function() {
          while (_buflen < 8) {
            if (_pos >= _str.length) {
              if (_buflen == 0) {
                return -1;
              }
              throw "unexpected end of file./" + _buflen;
            }
            var c = _str.charAt(_pos);
            _pos += 1;
            if (c == "=") {
              _buflen = 0;
              return -1;
            } else if (c.match(/^\s$/)) {
              continue;
            }
            _buffer = _buffer << 6 | decode(c.charCodeAt(0));
            _buflen += 6;
          }
          var n = _buffer >>> _buflen - 8 & 255;
          _buflen -= 8;
          return n;
        };
        var decode = function(c) {
          if (65 <= c && c <= 90) {
            return c - 65;
          } else if (97 <= c && c <= 122) {
            return c - 97 + 26;
          } else if (48 <= c && c <= 57) {
            return c - 48 + 52;
          } else if (c == 43) {
            return 62;
          } else if (c == 47) {
            return 63;
          } else {
            throw "c:" + c;
          }
        };
        return _this;
      };
      var gifImage = function(width, height) {
        var _width = width;
        var _height = height;
        var _data = new Array(width * height);
        var _this = {};
        _this.setPixel = function(x, y, pixel) {
          _data[y * _width + x] = pixel;
        };
        _this.write = function(out) {
          out.writeString("GIF87a");
          out.writeShort(_width);
          out.writeShort(_height);
          out.writeByte(128);
          out.writeByte(0);
          out.writeByte(0);
          out.writeByte(0);
          out.writeByte(0);
          out.writeByte(0);
          out.writeByte(255);
          out.writeByte(255);
          out.writeByte(255);
          out.writeString(",");
          out.writeShort(0);
          out.writeShort(0);
          out.writeShort(_width);
          out.writeShort(_height);
          out.writeByte(0);
          var lzwMinCodeSize = 2;
          var raster = getLZWRaster(lzwMinCodeSize);
          out.writeByte(lzwMinCodeSize);
          var offset = 0;
          while (raster.length - offset > 255) {
            out.writeByte(255);
            out.writeBytes(raster, offset, 255);
            offset += 255;
          }
          out.writeByte(raster.length - offset);
          out.writeBytes(raster, offset, raster.length - offset);
          out.writeByte(0);
          out.writeString(";");
        };
        var bitOutputStream = function(out) {
          var _out = out;
          var _bitLength = 0;
          var _bitBuffer = 0;
          var _this2 = {};
          _this2.write = function(data, length) {
            if (data >>> length != 0) {
              throw "length over";
            }
            while (_bitLength + length >= 8) {
              _out.writeByte(255 & (data << _bitLength | _bitBuffer));
              length -= 8 - _bitLength;
              data >>>= 8 - _bitLength;
              _bitBuffer = 0;
              _bitLength = 0;
            }
            _bitBuffer = data << _bitLength | _bitBuffer;
            _bitLength = _bitLength + length;
          };
          _this2.flush = function() {
            if (_bitLength > 0) {
              _out.writeByte(_bitBuffer);
            }
          };
          return _this2;
        };
        var getLZWRaster = function(lzwMinCodeSize) {
          var clearCode = 1 << lzwMinCodeSize;
          var endCode = (1 << lzwMinCodeSize) + 1;
          var bitLength = lzwMinCodeSize + 1;
          var table = lzwTable();
          for (var i = 0; i < clearCode; i += 1) {
            table.add(String.fromCharCode(i));
          }
          table.add(String.fromCharCode(clearCode));
          table.add(String.fromCharCode(endCode));
          var byteOut = byteArrayOutputStream();
          var bitOut = bitOutputStream(byteOut);
          bitOut.write(clearCode, bitLength);
          var dataIndex = 0;
          var s = String.fromCharCode(_data[dataIndex]);
          dataIndex += 1;
          while (dataIndex < _data.length) {
            var c = String.fromCharCode(_data[dataIndex]);
            dataIndex += 1;
            if (table.contains(s + c)) {
              s = s + c;
            } else {
              bitOut.write(table.indexOf(s), bitLength);
              if (table.size() < 4095) {
                if (table.size() == 1 << bitLength) {
                  bitLength += 1;
                }
                table.add(s + c);
              }
              s = c;
            }
          }
          bitOut.write(table.indexOf(s), bitLength);
          bitOut.write(endCode, bitLength);
          bitOut.flush();
          return byteOut.toByteArray();
        };
        var lzwTable = function() {
          var _map = {};
          var _size = 0;
          var _this2 = {};
          _this2.add = function(key2) {
            if (_this2.contains(key2)) {
              throw "dup key:" + key2;
            }
            _map[key2] = _size;
            _size += 1;
          };
          _this2.size = function() {
            return _size;
          };
          _this2.indexOf = function(key2) {
            return _map[key2];
          };
          _this2.contains = function(key2) {
            return typeof _map[key2] != "undefined";
          };
          return _this2;
        };
        return _this;
      };
      var createDataURL = function(width, height, getPixel) {
        var gif = gifImage(width, height);
        for (var y = 0; y < height; y += 1) {
          for (var x = 0; x < width; x += 1) {
            gif.setPixel(x, y, getPixel(x, y));
          }
        }
        var b = byteArrayOutputStream();
        gif.write(b);
        var base64 = base64EncodeOutputStream();
        var bytes = b.toByteArray();
        for (var i = 0; i < bytes.length; i += 1) {
          base64.writeByte(bytes[i]);
        }
        base64.flush();
        return "data:image/gif;base64," + base64;
      };
      return qrcode3;
    })();
    !(function() {
      qrcode2.stringToBytesFuncs["UTF-8"] = function(s) {
        function toUTF8Array(str) {
          var utf8 = [];
          for (var i = 0; i < str.length; i++) {
            var charcode = str.charCodeAt(i);
            if (charcode < 128) utf8.push(charcode);
            else if (charcode < 2048) {
              utf8.push(
                192 | charcode >> 6,
                128 | charcode & 63
              );
            } else if (charcode < 55296 || charcode >= 57344) {
              utf8.push(
                224 | charcode >> 12,
                128 | charcode >> 6 & 63,
                128 | charcode & 63
              );
            } else {
              i++;
              charcode = 65536 + ((charcode & 1023) << 10 | str.charCodeAt(i) & 1023);
              utf8.push(
                240 | charcode >> 18,
                128 | charcode >> 12 & 63,
                128 | charcode >> 6 & 63,
                128 | charcode & 63
              );
            }
          }
          return utf8;
        }
        return toUTF8Array(s);
      };
    })();
    (function(factory) {
      if (typeof define === "function" && define.amd) {
        define([], factory);
      } else if (typeof exports === "object") {
        module.exports = factory();
      }
    })(function() {
      return qrcode2;
    });
  }
});

// src/index.tsx
var import_ui9 = __toESM(require_ui(), 1);

// node_modules/react-icons/lib/iconBase.mjs
var import_react2 = __toESM(require_react(), 1);

// node_modules/react-icons/lib/iconContext.mjs
var import_react = __toESM(require_react(), 1);
var DefaultContext = {
  color: void 0,
  size: void 0,
  className: void 0,
  style: void 0,
  attr: void 0
};
var IconContext = import_react.default.createContext && /* @__PURE__ */ import_react.default.createContext(DefaultContext);

// node_modules/react-icons/lib/iconBase.mjs
var _excluded = ["attr", "size", "title"];
function _objectWithoutProperties(e, t) {
  if (null == e) return {};
  var o, r, i = _objectWithoutPropertiesLoose(e, t);
  if (Object.getOwnPropertySymbols) {
    var n = Object.getOwnPropertySymbols(e);
    for (r = 0; r < n.length; r++) o = n[r], -1 === t.indexOf(o) && {}.propertyIsEnumerable.call(e, o) && (i[o] = e[o]);
  }
  return i;
}
function _objectWithoutPropertiesLoose(r, e) {
  if (null == r) return {};
  var t = {};
  for (var n in r) if ({}.hasOwnProperty.call(r, n)) {
    if (-1 !== e.indexOf(n)) continue;
    t[n] = r[n];
  }
  return t;
}
function _extends() {
  return _extends = Object.assign ? Object.assign.bind() : function(n) {
    for (var e = 1; e < arguments.length; e++) {
      var t = arguments[e];
      for (var r in t) ({}).hasOwnProperty.call(t, r) && (n[r] = t[r]);
    }
    return n;
  }, _extends.apply(null, arguments);
}
function ownKeys(e, r) {
  var t = Object.keys(e);
  if (Object.getOwnPropertySymbols) {
    var o = Object.getOwnPropertySymbols(e);
    r && (o = o.filter(function(r2) {
      return Object.getOwnPropertyDescriptor(e, r2).enumerable;
    })), t.push.apply(t, o);
  }
  return t;
}
function _objectSpread(e) {
  for (var r = 1; r < arguments.length; r++) {
    var t = null != arguments[r] ? arguments[r] : {};
    r % 2 ? ownKeys(Object(t), true).forEach(function(r2) {
      _defineProperty(e, r2, t[r2]);
    }) : Object.getOwnPropertyDescriptors ? Object.defineProperties(e, Object.getOwnPropertyDescriptors(t)) : ownKeys(Object(t)).forEach(function(r2) {
      Object.defineProperty(e, r2, Object.getOwnPropertyDescriptor(t, r2));
    });
  }
  return e;
}
function _defineProperty(e, r, t) {
  return (r = _toPropertyKey(r)) in e ? Object.defineProperty(e, r, { value: t, enumerable: true, configurable: true, writable: true }) : e[r] = t, e;
}
function _toPropertyKey(t) {
  var i = _toPrimitive(t, "string");
  return "symbol" == typeof i ? i : i + "";
}
function _toPrimitive(t, r) {
  if ("object" != typeof t || !t) return t;
  var e = t[Symbol.toPrimitive];
  if (void 0 !== e) {
    var i = e.call(t, r || "default");
    if ("object" != typeof i) return i;
    throw new TypeError("@@toPrimitive must return a primitive value.");
  }
  return ("string" === r ? String : Number)(t);
}
function Tree2Element(tree) {
  return tree && tree.map((node, i) => /* @__PURE__ */ import_react2.default.createElement(node.tag, _objectSpread({
    key: i
  }, node.attr), Tree2Element(node.child)));
}
function GenIcon(data) {
  return (props) => /* @__PURE__ */ import_react2.default.createElement(IconBase, _extends({
    attr: _objectSpread({}, data.attr)
  }, props), Tree2Element(data.child));
}
function IconBase(props) {
  var elem = (conf) => {
    var attr = props.attr, size = props.size, title = props.title, svgProps = _objectWithoutProperties(props, _excluded);
    var computedSize = size || conf.size || "1em";
    var className;
    if (conf.className) className = conf.className;
    if (props.className) className = (className ? className + " " : "") + props.className;
    return /* @__PURE__ */ import_react2.default.createElement("svg", _extends({
      stroke: "currentColor",
      fill: "currentColor",
      strokeWidth: "0"
    }, conf.attr, attr, svgProps, {
      className,
      style: _objectSpread(_objectSpread({
        color: props.color || conf.color
      }, conf.style), props.style),
      height: computedSize,
      width: computedSize,
      xmlns: "http://www.w3.org/2000/svg"
    }), title && /* @__PURE__ */ import_react2.default.createElement("title", null, title), props.children);
  };
  return IconContext !== void 0 ? /* @__PURE__ */ import_react2.default.createElement(IconContext.Consumer, null, (conf) => elem(conf)) : elem(DefaultContext);
}

// node_modules/react-icons/fa/index.mjs
function FaVolumeUp(props) {
  return GenIcon({ "tag": "svg", "attr": { "viewBox": "0 0 576 512" }, "child": [{ "tag": "path", "attr": { "d": "M215.03 71.05L126.06 160H24c-13.26 0-24 10.74-24 24v144c0 13.25 10.74 24 24 24h102.06l88.97 88.95c15.03 15.03 40.97 4.47 40.97-16.97V88.02c0-21.46-25.96-31.98-40.97-16.97zm233.32-51.08c-11.17-7.33-26.18-4.24-33.51 6.95-7.34 11.17-4.22 26.18 6.95 33.51 66.27 43.49 105.82 116.6 105.82 195.58 0 78.98-39.55 152.09-105.82 195.58-11.17 7.32-14.29 22.34-6.95 33.5 7.04 10.71 21.93 14.56 33.51 6.95C528.27 439.58 576 351.33 576 256S528.27 72.43 448.35 19.97zM480 256c0-63.53-32.06-121.94-85.77-156.24-11.19-7.14-26.03-3.82-33.12 7.46s-3.78 26.21 7.41 33.36C408.27 165.97 432 209.11 432 256s-23.73 90.03-63.48 115.42c-11.19 7.14-14.5 22.07-7.41 33.36 6.51 10.36 21.12 15.14 33.12 7.46C447.94 377.94 480 319.54 480 256zm-141.77-76.87c-11.58-6.33-26.19-2.16-32.61 9.45-6.39 11.61-2.16 26.2 9.45 32.61C327.98 228.28 336 241.63 336 256c0 14.38-8.02 27.72-20.92 34.81-11.61 6.41-15.84 21-9.45 32.61 6.43 11.66 21.05 15.8 32.61 9.45 28.23-15.55 45.77-45 45.77-76.88s-17.54-61.32-45.78-76.86z" }, "child": [] }] })(props);
}
function FaVolumeDown(props) {
  return GenIcon({ "tag": "svg", "attr": { "viewBox": "0 0 384 512" }, "child": [{ "tag": "path", "attr": { "d": "M215.03 72.04L126.06 161H24c-13.26 0-24 10.74-24 24v144c0 13.25 10.74 24 24 24h102.06l88.97 88.95c15.03 15.03 40.97 4.47 40.97-16.97V89.02c0-21.47-25.96-31.98-40.97-16.98zm123.2 108.08c-11.58-6.33-26.19-2.16-32.61 9.45-6.39 11.61-2.16 26.2 9.45 32.61C327.98 229.28 336 242.62 336 257c0 14.38-8.02 27.72-20.92 34.81-11.61 6.41-15.84 21-9.45 32.61 6.43 11.66 21.05 15.8 32.61 9.45 28.23-15.55 45.77-45 45.77-76.88s-17.54-61.32-45.78-76.87z" }, "child": [] }] })(props);
}
function FaUserFriends(props) {
  return GenIcon({ "tag": "svg", "attr": { "viewBox": "0 0 640 512" }, "child": [{ "tag": "path", "attr": { "d": "M192 256c61.9 0 112-50.1 112-112S253.9 32 192 32 80 82.1 80 144s50.1 112 112 112zm76.8 32h-8.3c-20.8 10-43.9 16-68.5 16s-47.6-6-68.5-16h-8.3C51.6 288 0 339.6 0 403.2V432c0 26.5 21.5 48 48 48h288c26.5 0 48-21.5 48-48v-28.8c0-63.6-51.6-115.2-115.2-115.2zM480 256c53 0 96-43 96-96s-43-96-96-96-96 43-96 96 43 96 96 96zm48 32h-3.8c-13.9 4.8-28.6 8-44.2 8s-30.3-3.2-44.2-8H432c-20.4 0-39.2 5.9-55.7 15.4 24.4 26.3 39.7 61.2 39.7 99.8v38.4c0 2.2-.5 4.3-.6 6.4H592c26.5 0 48-21.5 48-48 0-61.9-50.1-112-112-112z" }, "child": [] }] })(props);
}
function FaTv(props) {
  return GenIcon({ "tag": "svg", "attr": { "viewBox": "0 0 640 512" }, "child": [{ "tag": "path", "attr": { "d": "M592 0H48A48 48 0 0 0 0 48v320a48 48 0 0 0 48 48h240v32H112a16 16 0 0 0-16 16v32a16 16 0 0 0 16 16h416a16 16 0 0 0 16-16v-32a16 16 0 0 0-16-16H352v-32h240a48 48 0 0 0 48-48V48a48 48 0 0 0-48-48zm-16 352H64V64h512z" }, "child": [] }] })(props);
}
function FaTimes(props) {
  return GenIcon({ "tag": "svg", "attr": { "viewBox": "0 0 352 512" }, "child": [{ "tag": "path", "attr": { "d": "M242.72 256l100.07-100.07c12.28-12.28 12.28-32.19 0-44.48l-22.24-22.24c-12.28-12.28-32.19-12.28-44.48 0L176 189.28 75.93 89.21c-12.28-12.28-32.19-12.28-44.48 0L9.21 111.45c-12.28 12.28-12.28 32.19 0 44.48L109.28 256 9.21 356.07c-12.28 12.28-12.28 32.19 0 44.48l22.24 22.24c12.28 12.28 32.2 12.28 44.48 0L176 322.72l100.07 100.07c12.28 12.28 32.2 12.28 44.48 0l22.24-22.24c12.28-12.28 12.28-32.19 0-44.48L242.72 256z" }, "child": [] }] })(props);
}
function FaStop(props) {
  return GenIcon({ "tag": "svg", "attr": { "viewBox": "0 0 448 512" }, "child": [{ "tag": "path", "attr": { "d": "M400 32H48C21.5 32 0 53.5 0 80v352c0 26.5 21.5 48 48 48h352c26.5 0 48-21.5 48-48V80c0-26.5-21.5-48-48-48z" }, "child": [] }] })(props);
}
function FaStepForward(props) {
  return GenIcon({ "tag": "svg", "attr": { "viewBox": "0 0 448 512" }, "child": [{ "tag": "path", "attr": { "d": "M384 44v424c0 6.6-5.4 12-12 12h-48c-6.6 0-12-5.4-12-12V291.6l-195.5 181C95.9 489.7 64 475.4 64 448V64c0-27.4 31.9-41.7 52.5-24.6L312 219.3V44c0-6.6 5.4-12 12-12h48c6.6 0 12 5.4 12 12z" }, "child": [] }] })(props);
}
function FaStepBackward(props) {
  return GenIcon({ "tag": "svg", "attr": { "viewBox": "0 0 448 512" }, "child": [{ "tag": "path", "attr": { "d": "M64 468V44c0-6.6 5.4-12 12-12h48c6.6 0 12 5.4 12 12v176.4l195.5-181C352.1 22.3 384 36.6 384 64v384c0 27.4-31.9 41.7-52.5 24.6L136 292.7V468c0 6.6-5.4 12-12 12H76c-6.6 0-12-5.4-12-12z" }, "child": [] }] })(props);
}
function FaPlay(props) {
  return GenIcon({ "tag": "svg", "attr": { "viewBox": "0 0 448 512" }, "child": [{ "tag": "path", "attr": { "d": "M424.4 214.7L72.4 6.6C43.8-10.3 0 6.1 0 47.9V464c0 37.5 40.7 60.1 72.4 41.3l352-208c31.4-18.5 31.5-64.1 0-82.6z" }, "child": [] }] })(props);
}
function FaPause(props) {
  return GenIcon({ "tag": "svg", "attr": { "viewBox": "0 0 448 512" }, "child": [{ "tag": "path", "attr": { "d": "M144 479H48c-26.5 0-48-21.5-48-48V79c0-26.5 21.5-48 48-48h96c26.5 0 48 21.5 48 48v352c0 26.5-21.5 48-48 48zm304-48V79c0-26.5-21.5-48-48-48h-96c-26.5 0-48 21.5-48 48v352c0 26.5 21.5 48 48 48h96c26.5 0 48-21.5 48-48z" }, "child": [] }] })(props);
}
function FaGamepad(props) {
  return GenIcon({ "tag": "svg", "attr": { "viewBox": "0 0 640 512" }, "child": [{ "tag": "path", "attr": { "d": "M480.07 96H160a160 160 0 1 0 114.24 272h91.52A160 160 0 1 0 480.07 96zM248 268a12 12 0 0 1-12 12h-52v52a12 12 0 0 1-12 12h-24a12 12 0 0 1-12-12v-52H84a12 12 0 0 1-12-12v-24a12 12 0 0 1 12-12h52v-52a12 12 0 0 1 12-12h24a12 12 0 0 1 12 12v52h52a12 12 0 0 1 12 12zm216 76a40 40 0 1 1 40-40 40 40 0 0 1-40 40zm64-96a40 40 0 1 1 40-40 40 40 0 0 1-40 40z" }, "child": [] }] })(props);
}
function FaForward(props) {
  return GenIcon({ "tag": "svg", "attr": { "viewBox": "0 0 512 512" }, "child": [{ "tag": "path", "attr": { "d": "M500.5 231.4l-192-160C287.9 54.3 256 68.6 256 96v320c0 27.4 31.9 41.8 52.5 24.6l192-160c15.3-12.8 15.3-36.4 0-49.2zm-256 0l-192-160C31.9 54.3 0 68.6 0 96v320c0 27.4 31.9 41.8 52.5 24.6l192-160c15.3-12.8 15.3-36.4 0-49.2z" }, "child": [] }] })(props);
}
function FaExpand(props) {
  return GenIcon({ "tag": "svg", "attr": { "viewBox": "0 0 448 512" }, "child": [{ "tag": "path", "attr": { "d": "M0 180V56c0-13.3 10.7-24 24-24h124c6.6 0 12 5.4 12 12v40c0 6.6-5.4 12-12 12H64v84c0 6.6-5.4 12-12 12H12c-6.6 0-12-5.4-12-12zM288 44v40c0 6.6 5.4 12 12 12h84v84c0 6.6 5.4 12 12 12h40c6.6 0 12-5.4 12-12V56c0-13.3-10.7-24-24-24H300c-6.6 0-12 5.4-12 12zm148 276h-40c-6.6 0-12 5.4-12 12v84h-84c-6.6 0-12 5.4-12 12v40c0 6.6 5.4 12 12 12h124c13.3 0 24-10.7 24-24V332c0-6.6-5.4-12-12-12zM160 468v-40c0-6.6-5.4-12-12-12H64v-84c0-6.6-5.4-12-12-12H12c-6.6 0-12 5.4-12 12v124c0 13.3 10.7 24 24 24h124c6.6 0 12-5.4 12-12z" }, "child": [] }] })(props);
}
function FaBackward(props) {
  return GenIcon({ "tag": "svg", "attr": { "viewBox": "0 0 512 512" }, "child": [{ "tag": "path", "attr": { "d": "M11.5 280.6l192 160c20.6 17.2 52.5 2.8 52.5-24.6V96c0-27.4-31.9-41.8-52.5-24.6l-192 160c-15.3 12.8-15.3 36.4 0 49.2zm256 0l192 160c20.6 17.2 52.5 2.8 52.5-24.6V96c0-27.4-31.9-41.8-52.5-24.6l-192 160c-15.3 12.8-15.3 36.4 0 49.2z" }, "child": [] }] })(props);
}

// src/util.ts
var import_ui = __toESM(require_ui(), 1);
var PLUGIN_NAME = "Couch PiP";
var POSITION_LABELS = {
  [7 /* TopLeft */]: "Top left",
  [0 /* Top */]: "Top",
  [1 /* TopRight */]: "Top right",
  [2 /* Right */]: "Right",
  [3 /* BottomRight */]: "Bottom right",
  [4 /* Bottom */]: "Bottom",
  [5 /* BottomLeft */]: "Bottom left",
  [6 /* Left */]: "Left",
  [8 /* Center */]: "Center"
};
var POSITION_XY = {
  [7 /* TopLeft */]: [0, 0],
  [0 /* Top */]: [0.5, 0],
  [1 /* TopRight */]: [1, 0],
  [6 /* Left */]: [0, 0.5],
  [8 /* Center */]: [0.5, 0.5],
  [2 /* Right */]: [1, 0.5],
  [5 /* BottomLeft */]: [0, 1],
  [4 /* Bottom */]: [0.5, 1],
  [3 /* BottomRight */]: [1, 1]
};
var clamp01 = (v, fallback) => typeof v === "number" && isFinite(v) ? Math.min(1, Math.max(0, v)) : fallback;
var placeOf = (s) => {
  const [gx, gy] = POSITION_XY[s.position] ?? [1, 0];
  return [clamp01(s.posX, gx), clamp01(s.posY, gy)];
};
var spotAt = (x, y) => {
  for (const [p, [gx, gy]] of Object.entries(POSITION_XY)) {
    if (Math.abs(gx - x) < 5e-3 && Math.abs(gy - y) < 5e-3) return Number(p);
  }
  return null;
};
var ASPECT = 9 / 16;
var MARGINS = [
  { label: "0", value: 0 },
  { label: "S", value: 0.02 },
  { label: "M", value: 0.04 },
  { label: "L", value: 0.07 }
];
var FALLBACK = { width: 854, height: 534, dpr: 1.5 };
var getMainWindow = () => {
  const root = import_ui.Router.WindowStore?.GamepadUIMainWindowInstance;
  return root?.BrowserWindow ?? null;
};
var getScreen = () => {
  const win = getMainWindow();
  if (win && win.innerWidth > 0 && win.innerHeight > 0) {
    return { width: win.innerWidth, height: win.innerHeight, dpr: win.devicePixelRatio || 1, detected: true };
  }
  return { ...FALLBACK, detected: false };
};
var isWebUrl = (url) => /^https?:\/\/[^\s]+$/i.test(url);
var hostOf = (url) => {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
};
var normalizeUrl = (input) => {
  const t = input.trim();
  if (!t) return t;
  if (/^[a-z][a-z0-9+.-]*:(?!\d)/i.test(t)) {
    return /^https?:\/\//i.test(t) ? t : "";
  }
  if (/^(\d{1,3}\.){3}\d{1,3}(:\d+)?(\/|$)/.test(t) || /^[^./]+(:\d+)(\/|$)/.test(t) || /\.local(:\d+)?(\/|$)/.test(t)) {
    return "http://" + t;
  }
  return "https://" + t;
};

// src/decky.ts
var api = window.__DECKY_SECRET_INTERNALS_DO_NOT_USE_OR_YOU_WILL_BE_FIRED_deckyLoaderAPIInit.connect(1, PLUGIN_NAME);
var callable = (method) => (...args) => api.call(method, ...args);
var routerHook = api.routerHook;
var toaster = api.toaster;
var fetchNoCors = api.fetchNoCors;
var definePlugin = (fn) => () => fn();

// src/pip.tsx
var import_ui2 = __toESM(require_ui(), 1);
var import_react4 = __toESM(require_react(), 1);

// src/store.ts
var import_react3 = __toESM(require_react(), 1);
var STORAGE_KEY = "couch-pip";
var PERSISTED = ["position", "margin", "size", "url", "bookmarks", "useDevicePixels", "autofill", "posX", "posY", "safe", "dark", "opacity", "volume"];
var defaults = {
  viewMode: 3 /* Closed */,
  previousMode: 2 /* Picture */,
  position: 1 /* TopRight */,
  visible: true,
  margin: 0.04,
  size: 0.28,
  url: "https://www.youtube.com",
  bookmarks: [],
  useDevicePixels: false,
  showDiagnostics: false,
  autofill: true,
  posX: null,
  posY: null,
  update: null,
  safe: false,
  remoteGuideTop: null,
  dark: "prefer",
  opacity: 1,
  volume: null
};
var load = () => {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "{}");
    const state2 = { ...defaults, ...saved };
    if (!/^https?:\/\//i.test(state2.url)) state2.url = defaults.url;
    state2.bookmarks = (Array.isArray(state2.bookmarks) ? state2.bookmarks : []).filter(
      (b) => b && typeof b.name === "string" && /^https?:\/\//i.test(b.url)
    );
    if (!["off", "prefer", "force"].includes(state2.dark)) state2.dark = defaults.dark;
    if (typeof state2.opacity !== "number" || !isFinite(state2.opacity)) state2.opacity = 1;
    state2.opacity = Math.min(1, Math.max(0.3, state2.opacity));
    if (typeof state2.volume !== "number" || !isFinite(state2.volume)) state2.volume = null;
    else state2.volume = Math.min(1, Math.max(0, state2.volume));
    return state2;
  } catch {
    return { ...defaults };
  }
};
var state = load();
var listeners = /* @__PURE__ */ new Set();
var getState = () => state;
var setState = (update) => {
  const patch = typeof update === "function" ? update(state) : update;
  state = { ...state, ...patch };
  try {
    const saved = {};
    for (const k of PERSISTED) saved[k] = state[k];
    localStorage.setItem(STORAGE_KEY, JSON.stringify(saved));
  } catch {
  }
  listeners.forEach((l) => l(state));
};
var useStore = () => {
  const [s, set] = (0, import_react3.useState)(state);
  (0, import_react3.useEffect)(() => {
    listeners.add(set);
    set(state);
    return () => {
      listeners.delete(set);
    };
  }, []);
  return s;
};

// src/backend.ts
var attach = callable("attach");
var detach = callable("detach");
var listTargets = callable("list_targets");
var nav = callable("nav");
var click = callable("click");
var key = callable("key");
var insertText = callable("insert_text");
var media = callable("media");
var back = callable("back");
var reload = callable("reload");
var setOptions = callable("set_options");
var listInputDevices = callable("list_input_devices");
var padsStart = callable("pads_start");
var padsStop = callable("pads_stop");
var padsStatus = callable("pads_status");
var snapshot = callable("snapshot");
var drmCheck = callable("drm_check");
var fillStatus = callable("fill_status");
var pointer = callable("pointer");
var ensureAttached = async (url, tries = 8) => {
  let last = { ok: false, error: "not tried" };
  for (let i = 0; i < tries; i++) {
    last = await attach(url);
    if (last.ok) return last;
    await new Promise((r) => setTimeout(r, 500));
  }
  return last;
};
var withPage = async (url, action) => {
  let res = await action();
  if (!res.ok && /not connected|session closed|websocket closed/i.test(res.error ?? "")) {
    const a = await ensureAttached(url, 4);
    if (!a.ok) return { ok: false, error: a.error };
    res = await action();
  }
  return res;
};
var changeVolume = async (amount) => {
  const r = await media("volume", amount);
  const m = r.ok && typeof r.result === "string" ? /Volume (\d+)%/.exec(r.result) : null;
  if (m) setState({ volume: Math.min(1, Number(m[1]) / 100) });
  return r;
};
var jfStatus = callable("jf_status");
var jfLogin = callable("jf_login");
var jfLogout = callable("jf_logout");
var jfBrowse = callable("jf_browse");
var jfPrepare = callable("jf_prepare");
var jfStart = callable("jf_start");
var jfControl = callable("jf_control");
var jfTogetherUrl = callable("jf_together_url");
var jfTogether = callable("jf_together");

// src/pip.tsx
var import_jsx_runtime = __toESM(require_jsx_runtime(), 1);
var isCompositionHook = (fn) => {
  if (typeof fn !== "function") return false;
  const src = fn.toString();
  return src.includes("AddMinimumCompositionStateRequest") && src.includes("ChangeMinimumCompositionStateRequest") && src.includes("RemoveMinimumCompositionStateRequest") && !src.includes("m_mapCompositionStateRequests");
};
var findCompositionHook = () => {
  try {
    return (0, import_ui2.findModuleExport)?.(isCompositionHook) ?? (0, import_ui2.findModuleChild)?.((m) => {
      if (typeof m !== "object" || !m) return void 0;
      for (const prop in m) if (isCompositionHook(m[prop])) return m[prop];
    }) ?? null;
  } catch {
    return null;
  }
};
var moduleCompositionHook = findCompositionHook();
var REQUEST_NAME = "CouchPiP";
var compositionStore = () => {
  const stores = [
    import_ui2.Router.WindowStore?.GamepadUIMainWindowInstance,
    window.SteamUIStore?.WindowStore?.GamepadUIMainWindowInstance
  ];
  for (const w of stores) {
    const store = w?.CompositionStateStore ?? w?.m_CompositionStateStore;
    if (typeof store?.AddMinimumCompositionStateRequest === "function" && typeof store?.RemoveMinimumCompositionStateRequest === "function")
      return store;
  }
  return null;
};
var compositionMethod = "not started";
var OverGame = () => {
  const [store] = (0, import_react4.useState)(compositionStore);
  (0, import_react4.useEffect)(() => {
    if (!store) return;
    compositionMethod = "main window store";
    try {
      store.AddMinimumCompositionStateRequest(1 /* Notification */, REQUEST_NAME);
    } catch (e) {
      compositionMethod = `store failed: ${e}`;
      return;
    }
    return () => {
      try {
        store.RemoveMinimumCompositionStateRequest(1 /* Notification */, REQUEST_NAME);
      } catch {
      }
    };
  }, [store]);
  if (!store) {
    if (moduleCompositionHook) {
      compositionMethod = "Steam hook";
      moduleCompositionHook(1 /* Notification */);
    } else {
      compositionMethod = "not found (picture only shows with Steam's menus open)";
    }
  }
  return null;
};
var lastBounds = null;
var VIEW_NAME = "couchpip";
var currentView = null;
var viewFunctions = () => {
  const names = (o) => {
    const out = /* @__PURE__ */ new Set();
    for (let p = o; p && p !== Object.prototype; p = Object.getPrototypeOf(p)) {
      Object.getOwnPropertyNames(p).forEach((n) => {
        try {
          if (typeof o[n] === "function" && n !== "constructor") out.add(n);
        } catch {
        }
      });
    }
    return [...out].sort();
  };
  if (!currentView) return "Open the picture first.";
  let browser = null;
  try {
    browser = currentView.GetBrowser();
  } catch {
  }
  return `View: ${names(currentView).join(", ")}

Browser: ${browser ? names(browser).join(", ") : "?"}`;
};
var Browser = ({ url, visible, bounds, devicePixels, controlling }) => {
  const [{ view, browser }] = (0, import_react4.useState)(() => {
    const root = import_ui2.Router.WindowStore?.GamepadUIMainWindowInstance;
    const view2 = root.CreateBrowserView(VIEW_NAME);
    currentView = view2;
    return { view: view2, browser: view2.GetBrowser() };
  });
  (0, import_react4.useEffect)(() => {
    browser.SetVisible(visible);
  }, [visible]);
  (0, import_react4.useEffect)(() => {
    if (controlling) return;
    const release = () => {
      try {
        browser.SetFocus?.(false);
      } catch {
      }
    };
    release();
    const timer = setInterval(release, 1e3);
    return () => clearInterval(timer);
  }, [controlling, url, visible]);
  (0, import_react4.useEffect)(() => {
    view.LoadURL(url);
  }, [url]);
  (0, import_react4.useEffect)(() => {
    const scale = devicePixels ? getScreen().dpr : 1;
    const b = {
      x: Math.round(bounds.x * scale),
      y: Math.round(bounds.y * scale),
      width: Math.round(bounds.width * scale),
      height: Math.round(bounds.height * scale)
    };
    lastBounds = b;
    browser.SetBounds(b.x, b.y, b.width, b.height);
  }, [bounds.x, bounds.y, bounds.width, bounds.height, devicePixels]);
  (0, import_react4.useEffect)(() => () => {
    view.Destroy();
  }, []);
  return null;
};
var getObstructions = () => {
  const trees = (0, import_ui2.getGamepadNavigationTrees)();
  const widthOf = (id) => {
    const win = trees.find((t) => t?.id === id)?.m_Root?.m_element?.ownerDocument?.defaultView;
    return win && !win.document.hidden ? win.outerWidth : 0;
  };
  return { nav: widthOf("MainNavMenuContainer"), qam: widthOf("QuickAccess-NA") };
};
var useObstructions = () => {
  const [state2, setState2] = (0, import_react4.useState)(getObstructions());
  (0, import_react4.useEffect)(() => {
    const timer = setInterval(() => {
      setState2((cur) => {
        const next = getObstructions();
        return next.nav === cur.nav && next.qam === cur.qam ? cur : next;
      });
    }, 250);
    return () => clearInterval(timer);
  }, []);
  return state2;
};
var computeBounds = (s, obs) => {
  const screen = getScreen();
  const area = {
    x: obs.nav,
    y: 0,
    width: screen.width - obs.nav - obs.qam,
    height: screen.height
  };
  if (s.viewMode === 4 /* Remote */) {
    const m = Math.round(screen.height * 0.03);
    const guideTop = s.remoteGuideTop ?? screen.height * 0.68;
    const height2 = Math.round(Math.min(screen.height * 0.75, Math.max(screen.height * 0.3, guideTop - m * 2)));
    return { x: area.x + m, y: m, width: area.width - m * 2, height: height2 };
  }
  const margin = Math.round(screen.height * (s.viewMode === 1 /* Expand */ ? 0.04 : s.margin));
  const box = { x: area.x + margin, y: area.y + margin, width: area.width - margin * 2, height: area.height - margin * 2 };
  if (s.viewMode === 1 /* Expand */) return box;
  const full = { x: margin, y: margin, width: screen.width - margin * 2, height: screen.height - margin * 2 };
  let width = Math.round(screen.width * s.size);
  let height = Math.round(width * ASPECT);
  if (width > full.width) {
    width = full.width;
    height = Math.round(width * ASPECT);
  }
  if (height > full.height) {
    height = full.height;
    width = Math.round(height / ASPECT);
  }
  const [fx, fy] = placeOf(s);
  let x = full.x + fx * Math.max(0, full.width - width);
  const y = full.y + fy * Math.max(0, full.height - height);
  if (obs.qam > 0) {
    const limit = screen.width - obs.qam - margin;
    if (x + width > limit) x = Math.max(margin, limit - width);
  }
  if (obs.nav > 0) {
    const limit = obs.nav + margin;
    if (x < limit) x = Math.min(limit, Math.max(margin, screen.width - obs.qam - margin - width));
  }
  return { x: Math.round(x), y: Math.round(y), width, height };
};
var useAutoAttach = (url, autofill, safe, dark, opacity, volume) => {
  (0, import_react4.useEffect)(() => {
    let cancelled = false;
    (async () => {
      await setOptions(autofill, safe, dark, opacity, volume);
      if (safe && dark === "off" && opacity >= 0.999) return;
      const r = await ensureAttached(url, 20);
      if (!cancelled && !r.ok) console.warn("Couch PiP: couldn't connect to page", r.error);
    })();
    return () => {
      cancelled = true;
    };
  }, [url, autofill, safe, dark, opacity, volume]);
};
var Pip = () => {
  const s = useStore();
  useAutoAttach(s.url, s.autofill, s.safe, s.dark, s.opacity, s.volume);
  const obs = useObstructions();
  const bounds = computeBounds(s, s.viewMode === 4 /* Remote */ ? { nav: 0, qam: 0 } : obs);
  return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(
    Browser,
    {
      url: s.url,
      visible: s.visible,
      bounds,
      devicePixels: s.useDevicePixels,
      controlling: s.viewMode === 4 /* Remote */
    }
  );
};
var PipOuter = () => {
  const { viewMode } = useStore();
  if (viewMode === 3 /* Closed */) return null;
  return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)(OverGame, {}),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Pip, {})
  ] });
};

// src/settings.tsx
var import_ui8 = __toESM(require_ui(), 1);
var import_react10 = __toESM(require_react(), 1);

// src/modals.tsx
var import_ui3 = __toESM(require_ui(), 1);
var import_react5 = __toESM(require_react(), 1);
var import_jsx_runtime2 = __toESM(require_jsx_runtime(), 1);
var useHidePip = () => {
  (0, import_react5.useEffect)(() => {
    setState({ visible: false });
    return () => setState({ visible: true });
  }, []);
};
var BUILT_IN = [{ name: "YouTube", url: "https://www.youtube.com" }];
var openUrl = (url) => {
  const full = normalizeUrl(url);
  if (!isWebUrl(full)) return;
  setState((s) => ({
    url: full,
    viewMode: s.viewMode === 3 /* Closed */ ? 2 /* Picture */ : s.viewMode,
    visible: true
  }));
};
var AddressModal = ({ closeModal, title, withName }) => {
  useHidePip();
  const [url, setUrl] = (0, import_react5.useState)(withName ? "" : getState().url);
  const [name, setName] = (0, import_react5.useState)("");
  return /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)(
    import_ui3.ConfirmModal,
    {
      closeModal,
      strTitle: title,
      strOKButtonText: withName ? "Save and open" : "Open",
      onOK: () => {
        const full = normalizeUrl(url);
        if (!isWebUrl(full)) return;
        if (withName) {
          const bm = { name: name.trim() || hostOf(full), url: full };
          setState((s) => ({ bookmarks: [...s.bookmarks.filter((b) => b.url !== full), bm] }));
        }
        openUrl(full);
      },
      children: [
        withName && /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(import_ui3.TextField, { label: "Name", placeholder: "My site", value: name, onChange: (e) => setName(e.target.value) }),
        /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(
          import_ui3.TextField,
          {
            label: "Address",
            description: withName ? "A web address, or a home server such as 192.168.1.20:8096" : void 0,
            value: url,
            focusOnMount: !withName,
            onChange: (e) => setUrl(e.target.value)
          }
        )
      ]
    }
  );
};
var showAddressModal = () => (0, import_ui3.showModal)(/* @__PURE__ */ (0, import_jsx_runtime2.jsx)(AddressModal, { title: "Go to address" }));
var showAddServerModal = () => (0, import_ui3.showModal)(/* @__PURE__ */ (0, import_jsx_runtime2.jsx)(AddressModal, { title: "Add a site or server", withName: true }));
var SourcesModal = ({ closeModal }) => {
  useHidePip();
  const { bookmarks, url } = useStore();
  const pick = (u) => {
    openUrl(u);
    closeModal?.();
  };
  const row = { width: "100%", marginBottom: 8, textAlign: "left" };
  return /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)(import_ui3.ModalRoot, { closeModal, onCancel: closeModal, children: [
    /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("div", { style: { fontSize: 22, fontWeight: 600, marginBottom: 12 }, children: "Watch\u2026" }),
    /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)(import_ui3.Focusable, { style: { display: "flex", flexDirection: "column", maxHeight: "60vh", overflowY: "auto" }, children: [
      bookmarks.map((b) => /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)(
        import_ui3.DialogButton,
        {
          style: row,
          onClick: () => pick(b.url),
          onSecondaryActionDescription: "Remove",
          onSecondaryButton: () => setState((s) => ({ bookmarks: s.bookmarks.filter((x) => x.url !== b.url) })),
          children: [
            "\u2605 ",
            b.name,
            /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { style: { opacity: 0.6, marginLeft: 8, fontSize: "0.8em" }, children: hostOf(b.url) })
          ]
        },
        b.url
      )),
      BUILT_IN.map((b) => /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)(import_ui3.DialogButton, { style: row, onClick: () => pick(b.url), children: [
        b.name,
        b.note && /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("span", { style: { opacity: 0.6, marginLeft: 8, fontSize: "0.8em" }, children: [
          "(",
          b.note,
          ")"
        ] })
      ] }, b.url)),
      /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(
        import_ui3.DialogButton,
        {
          style: row,
          onClick: () => {
            closeModal?.();
            showAddServerModal();
          },
          children: "+ Add a site\u2026"
        }
      ),
      !bookmarks.some((b) => b.url === url) && url && /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)(
        import_ui3.DialogButton,
        {
          style: row,
          onClick: () => setState((s) => ({ bookmarks: [...s.bookmarks, { name: hostOf(s.url), url: s.url }] })),
          children: [
            "\u2606 Save current page (",
            hostOf(url),
            ")"
          ]
        }
      )
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("div", { style: { opacity: 0.6, fontSize: 13, marginTop: 8 }, children: "Press X on a saved item to remove it." })
  ] });
};
var showSourcesModal = () => (0, import_ui3.showModal)(/* @__PURE__ */ (0, import_jsx_runtime2.jsx)(SourcesModal, {}));
var TypeModal = ({ closeModal, onSend }) => {
  useHidePip();
  const [text, setText] = (0, import_react5.useState)("");
  const [hidden, setHidden] = (0, import_react5.useState)(false);
  return /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(
    import_ui3.ConfirmModal,
    {
      closeModal,
      strTitle: "Type into the page",
      strOKButtonText: "Type",
      strMiddleButtonText: "Type + Enter",
      onMiddleButton: () => {
        onSend(text, true);
        closeModal?.();
      },
      onOK: () => onSend(text, false),
      children: /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(
        import_ui3.Focusable,
        {
          onSecondaryActionDescription: hidden ? "Show text" : "Hide text",
          onSecondaryButton: () => setHidden(!hidden),
          children: /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(
            import_ui3.TextField,
            {
              focusOnMount: true,
              bIsPassword: hidden,
              description: "Press X to hide the text (for passwords).",
              value: text,
              onChange: (e) => setText(e.target.value)
            }
          )
        }
      )
    }
  );
};
var showTypeModal = (onSend) => (0, import_ui3.showModal)(/* @__PURE__ */ (0, import_jsx_runtime2.jsx)(TypeModal, { onSend }));

// src/jellyfin.tsx
var import_ui5 = __toESM(require_ui(), 1);
var import_react7 = __toESM(require_react(), 1);

// src/whos-watching.tsx
var import_ui4 = __toESM(require_ui(), 1);
var import_react6 = __toESM(require_react(), 1);
var import_qrcode = __toESM(require_qrcode(), 1);
var import_jsx_runtime3 = __toESM(require_jsx_runtime(), 1);
var api2 = {
  overview: callable("who_overview"),
  setServer: callable("who_set_server"),
  switchTo: callable("who_switch"),
  pick: callable("who_pick"),
  forget: callable("who_forget"),
  remoteStart: callable("who_remote_start"),
  remoteStatus: callable("who_remote_status"),
  remoteStop: callable("who_remote_stop")
};
var BADGE = ["#cba6f7", "#f5c2e7", "#89b4fa", "#a6e3a1", "#fab387", "#94e2d5", "#f9e2af", "#b4befe"];
var badgeColor = (id) => {
  let h = 0;
  for (const c of id) h = h * 31 + c.charCodeAt(0) >>> 0;
  return BADGE[h % BADGE.length];
};
var QrCode = ({ value, size = 200 }) => {
  const qr = (0, import_qrcode.default)(0, "M");
  qr.addData(value);
  qr.make();
  const n = qr.getModuleCount();
  const m = 2;
  let d = "";
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (qr.isDark(r, c)) d += `M${c + m} ${r + m}h1v1h-1z`;
  return /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("svg", { width: size, height: size, viewBox: `0 0 ${n + 2 * m} ${n + 2 * m}`, shapeRendering: "crispEdges", style: { display: "block" }, children: [
    /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("rect", { width: "100%", height: "100%", fill: "#fff" }),
    /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("path", { d, fill: "#000" })
  ] });
};
var Tile = ({ p, note, onClick }) => /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)(
  import_ui4.DialogButton,
  {
    onClick,
    style: { width: 150, minWidth: 150, height: 150, padding: 8, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 8 },
    children: [
      /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(
        "div",
        {
          style: {
            width: 64,
            height: 64,
            borderRadius: "50%",
            background: badgeColor(p.id),
            color: "#1e1e2e",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            fontSize: 24,
            fontWeight: 700
          },
          children: p.initials
        }
      ),
      /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("div", { style: { fontSize: 16, maxWidth: 134, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }, children: p.name }),
      note && /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("div", { style: { fontSize: 11, opacity: 0.7, marginTop: -6 }, children: note })
    ]
  }
);
var Row = ({ children }) => /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(import_ui4.Focusable, { style: { display: "flex", gap: 8, marginTop: 16, flexWrap: "wrap" }, "flow-children": "horizontal", children });
var WhoModal = ({ appName, onSignedIn, opts, closeModal }) => {
  const [ov, setOv] = (0, import_react6.useState)(null);
  const [view, setView] = (0, import_react6.useState)({ kind: "list" });
  const [msg, setMsg] = (0, import_react6.useState)("");
  const [busy, setBusy] = (0, import_react6.useState)(false);
  const [server, setServer] = (0, import_react6.useState)("");
  const [name, setName] = (0, import_react6.useState)("");
  const [pw, setPw] = (0, import_react6.useState)("");
  const [remote, setRemote] = (0, import_react6.useState)(null);
  const load2 = async () => {
    const o = await api2.overview();
    setOv(o);
    setServer(o.server);
    if (!o.server) setView({ kind: "server" });
    if (o.error) setMsg(o.error);
  };
  (0, import_react6.useEffect)(() => {
    load2().catch((e) => setMsg(String(e?.message ?? e)));
  }, []);
  const done = (who) => {
    try {
      toaster?.toast({ title: appName, body: `Hi ${who}! You're signed in.` });
    } catch {
    }
    onSignedIn();
    closeModal?.();
  };
  const run = async (fn) => {
    if (busy) return;
    setBusy(true);
    setMsg("");
    try {
      await fn();
    } catch (e) {
      setMsg(e?.message ?? String(e));
    }
    setBusy(false);
  };
  (0, import_react6.useEffect)(() => {
    if (view.kind !== "phone") return;
    let alive = true;
    api2.remoteStart().then((r) => alive && setRemote(r));
    const t = setInterval(async () => {
      const r = await api2.remoteStatus();
      if (!alive) return;
      setRemote(r);
      if (r.done) {
        alive = false;
        done(r.done.name);
      }
    }, 1500);
    return () => {
      alive = false;
      clearInterval(t);
      api2.remoteStop();
    };
  }, [view.kind]);
  const title = { list: opts.question ?? "Who's watching?", server: "Your Jellyfin server", password: "Sign in", phone: "Sign in with your phone", remove: "Remove someone" }[view.kind];
  const back2 = /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(import_ui4.DialogButton, { onClick: () => {
    setMsg("");
    setView({ kind: "list" });
  }, children: "Back" });
  let body = null;
  if (!ov) {
    body = /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("div", { style: { opacity: 0.7 }, children: "Loading\u2026" });
  } else if (view.kind === "server") {
    body = /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)(import_jsx_runtime3.Fragment, { children: [
      /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(
        import_ui4.TextField,
        {
          label: "Server address",
          description: "The address you use for Jellyfin, for example 192.168.1.20:8096. You only set this once.",
          value: server,
          focusOnMount: true,
          onChange: (e) => setServer(e.target.value)
        }
      ),
      /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)(Row, { children: [
        /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(
          import_ui4.DialogButton,
          {
            disabled: busy,
            onClick: () => run(async () => {
              const o = await api2.setServer(server);
              if (!o.ok) throw new Error(o.error ?? "Couldn't reach that server");
              setOv(o);
              setView({ kind: "list" });
            }),
            children: busy ? "Checking\u2026" : "Continue"
          }
        ),
        ov.server && back2
      ] })
    ] });
  } else if (view.kind === "list") {
    const none = !ov.people.length && !ov.users.length;
    body = /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)(import_jsx_runtime3.Fragment, { children: [
      /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)(import_ui4.Focusable, { style: { display: "flex", gap: 10, flexWrap: "wrap" }, "flow-children": "horizontal", children: [
        ov.people.map((p) => /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(
          Tile,
          {
            p,
            onClick: () => run(async () => {
              const r = await api2.switchTo(p.id);
              if (r.ok) return done(r.name || p.name);
              if (r.expired) {
                setName(p.name);
                setPw("");
                setView({ kind: "password", name: p.name });
              }
              throw new Error(r.error ?? "Couldn't switch");
            })
          },
          p.id
        )),
        ov.users.map((u) => /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(
          Tile,
          {
            p: u,
            note: u.hasPassword ? "New here" : "New here \xB7 no password",
            onClick: () => {
              if (!u.hasPassword) {
                run(async () => {
                  const r = await api2.pick(u.name, "");
                  if (!r.ok) throw new Error(r.error ?? "Couldn't sign in");
                  done(r.name || u.name);
                });
              } else {
                setName(u.name);
                setPw("");
                setMsg("");
                setView({ kind: "password", name: u.name });
              }
            }
          },
          u.id
        ))
      ] }),
      none && /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("div", { style: { fontSize: 13, opacity: 0.8 }, children: "Jellyfin isn't listing anyone (people can be hidden from its sign-in screen). Use your phone, or type a name." }),
      /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)(Row, { children: [
        /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(import_ui4.DialogButton, { onClick: () => setView({ kind: "phone" }), children: "Sign in with your phone\u2026" }),
        /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(import_ui4.DialogButton, { onClick: () => {
          setName("");
          setPw("");
          setMsg("");
          setView({ kind: "password", name: "", typed: true });
        }, children: "Type a name\u2026" })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)(Row, { children: [
        ov.people.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(import_ui4.DialogButton, { onClick: () => setView({ kind: "remove" }), children: "Remove someone\u2026" }),
        /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(import_ui4.DialogButton, { onClick: () => setView({ kind: "server" }), children: "Change server\u2026" }),
        /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(import_ui4.DialogButton, { onClick: closeModal, children: "Close" })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { style: { fontSize: 12, opacity: 0.65, marginTop: 12, wordBreak: "break-all" }, children: [
        ov.serverName ? `${ov.serverName} \xB7 ` : "",
        ov.server,
        ". Passwords are never saved: each person's Jellyfin sign-in key stays on this machine, so next time it's one tap."
      ] })
    ] });
  } else if (view.kind === "password") {
    body = /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)(import_jsx_runtime3.Fragment, { children: [
      view.typed ? /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(import_ui4.TextField, { label: "Jellyfin user name", value: name, focusOnMount: true, onChange: (e) => setName(e.target.value) }) : /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("div", { style: { fontSize: 18, marginBottom: 8 }, children: view.name }),
      /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(
        import_ui4.TextField,
        {
          label: "Password",
          description: "Leave it empty if this account has no password.",
          bIsPassword: true,
          value: pw,
          focusOnMount: !view.typed,
          onChange: (e) => setPw(e.target.value)
        }
      ),
      /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)(Row, { children: [
        /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(
          import_ui4.DialogButton,
          {
            disabled: busy,
            onClick: () => run(async () => {
              const r = await api2.pick(view.typed ? name : view.name, pw);
              if (!r.ok) throw new Error(r.error ?? "Couldn't sign in");
              done(r.name || name);
            }),
            children: busy ? "Signing in\u2026" : "Sign in"
          }
        ),
        /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(import_ui4.DialogButton, { onClick: () => setView({ kind: "phone" }), children: "Type it on my phone instead\u2026" }),
        back2
      ] })
    ] });
  } else if (view.kind === "phone") {
    body = /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)(import_jsx_runtime3.Fragment, { children: [
      /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { style: { display: "flex", gap: 24, alignItems: "flex-start", flexWrap: "wrap" }, children: [
        /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { style: { display: "flex", flexDirection: "column", gap: 8, maxWidth: 260 }, children: [
          /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("div", { style: { fontWeight: 600 }, children: "Scan with your phone's camera" }),
          remote?.url ? /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(QrCode, { value: remote.url }) : /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("div", { style: { width: 200, height: 200, opacity: 0.6 }, children: remote ? "" : "Getting ready\u2026" }),
          remote?.url && /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("div", { style: { fontSize: 12, opacity: 0.75, wordBreak: "break-all" }, children: remote.url }),
          /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("div", { style: { fontSize: 12, opacity: 0.75 }, children: "Phone must be on the home Wi-Fi. Pick your name and type your password there." })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { style: { display: "flex", flexDirection: "column", gap: 8, maxWidth: 280 }, children: [
          /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("div", { style: { fontWeight: 600 }, children: "Or use Quick Connect" }),
          remote?.code ? /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)(import_jsx_runtime3.Fragment, { children: [
            /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("div", { style: { fontSize: 44, fontWeight: 700, letterSpacing: 6, color: "#cba6f7" }, children: remote.code }),
            /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("div", { style: { fontSize: 13, opacity: 0.8 }, children: "In a Jellyfin app where you're already signed in: open your profile, then Quick Connect, and enter this code." })
          ] }) : /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("div", { style: { fontSize: 13, opacity: 0.8 }, children: remote?.qcNote || (remote ? "Quick Connect isn't available." : "Asking Jellyfin\u2026") }),
          remote?.code && remote.qcNote && /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("div", { style: { fontSize: 12, opacity: 0.7 }, children: remote.qcNote })
        ] })
      ] }),
      remote?.error && /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("div", { style: { color: "#f38ba8", marginTop: 8 }, children: remote.error }),
      /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("div", { style: { fontSize: 12, opacity: 0.6, marginTop: 8 }, children: "Waiting\u2026 this closes by itself once you're in." }),
      /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(Row, { children: back2 })
    ] });
  } else if (view.kind === "remove") {
    body = /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)(import_jsx_runtime3.Fragment, { children: [
      /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("div", { style: { fontSize: 13, opacity: 0.8, marginBottom: 8 }, children: "Tap someone to remove them from this machine. They can sign in again any time." }),
      /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(import_ui4.Focusable, { style: { display: "flex", gap: 10, flexWrap: "wrap" }, "flow-children": "horizontal", children: ov.people.map((p) => /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(
        Tile,
        {
          p,
          note: "Remove",
          onClick: () => run(async () => {
            const o = await api2.forget(p.id);
            setOv(o);
            onSignedIn();
            if (!o.people.length) setView({ kind: "list" });
          })
        },
        p.id
      )) }),
      /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(Row, { children: back2 })
    ] });
  }
  return /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)(import_ui4.ModalRoot, { closeModal, onCancel: closeModal, children: [
    opts.extra,
    /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("div", { style: { fontSize: 22, fontWeight: 600, marginBottom: 12 }, children: title }),
    body,
    msg && /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("div", { style: { color: "#f38ba8", marginTop: 10 }, children: msg })
  ] });
};
var showWhosWatching = (appName, onSignedIn, opts = {}) => (0, import_ui4.showModal)(/* @__PURE__ */ (0, import_jsx_runtime3.jsx)(WhoModal, { appName, onSignedIn, opts }));

// src/jellyfin.tsx
var import_jsx_runtime4 = __toESM(require_jsx_runtime(), 1);
var statusCache = null;
var statusListeners = /* @__PURE__ */ new Set();
var refreshStatus = async () => {
  const s = await jfStatus();
  statusCache = s;
  statusListeners.forEach((l) => l(s));
  return s;
};
var useJfStatus = () => {
  const [s, set] = (0, import_react7.useState)(statusCache);
  (0, import_react7.useEffect)(() => {
    statusListeners.add(set);
    refreshStatus();
    return () => {
      statusListeners.delete(set);
    };
  }, []);
  return s;
};
var notify = (body) => {
  try {
    toaster?.toast({ title: "Jellyfin", body });
  } catch {
  }
};
var time = (s) => {
  s = Math.max(0, Math.floor(s || 0));
  const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), sec = s % 60;
  return (h ? `${h}:${String(m).padStart(2, "0")}` : `${m}`) + `:${String(sec).padStart(2, "0")}`;
};
var playJellyfin = async (itemId, opts = {}) => {
  const prep = await jfPrepare(itemId, opts.context ?? "", !!opts.shuffle, !!opts.resume);
  if (!prep.ok || !prep.url) {
    notify(prep.error ?? "Couldn't play that");
    return;
  }
  setState((s) => ({
    url: prep.url,
    viewMode: s.viewMode === 3 /* Closed */ || s.viewMode === 4 /* Remote */ ? 2 /* Picture */ : s.viewMode,
    visible: true
  }));
  const r = await jfStart(prep.url);
  if (!r.ok) notify(r.error ?? "Couldn't start playing");
  nowListeners.forEach((l) => l());
};
var HidePip = () => {
  useHidePip();
  return null;
};
var showJellyfinSetup = () => showWhosWatching("Couch PiP", () => {
  refreshStatus();
}, { question: "Who's watching?", extra: /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(HidePip, {}) });
var HOME = {
  movies: {
    title: "Movies",
    entries: [
      { label: "Continue watching", screen: { title: "Continue watching", view: "resume" } },
      { label: "Recently added", screen: { title: "Recently added", view: "recent_movies" } },
      { label: "All movies", screen: { title: "Movies", view: "movies" } }
    ]
  },
  shows: {
    title: "TV shows",
    entries: [
      { label: "Next up", screen: { title: "Next up", view: "nextup" } },
      { label: "Continue watching", screen: { title: "Continue watching", view: "resume" } },
      { label: "All shows", screen: { title: "TV shows", view: "shows" } }
    ]
  }
};
var CONTAINERS = /* @__PURE__ */ new Set(["MusicAlbum", "MusicArtist", "Playlist", "Series", "Season", "BoxSet", "Folder", "CollectionFolder"]);
var ResumeModal = ({ closeModal, item, context }) => {
  useHidePip();
  return /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(
    import_ui5.ConfirmModal,
    {
      closeModal,
      strTitle: item.name,
      strDescription: `You stopped at ${time(item.resume)}${item.runtime ? ` of ${time(item.runtime)}` : ""}.`,
      strOKButtonText: `Resume from ${time(item.resume)}`,
      strMiddleButtonText: "Start over",
      onMiddleButton: () => {
        closeModal?.();
        playJellyfin(item.id, { context, resume: false });
      },
      onOK: () => playJellyfin(item.id, { context, resume: true })
    }
  );
};
var BrowserModal = ({ closeModal, section }) => {
  useHidePip();
  const home = HOME[section];
  const [stack, setStack] = (0, import_react7.useState)([]);
  const [items, setItems] = (0, import_react7.useState)([]);
  const [total, setTotal] = (0, import_react7.useState)(0);
  const [msg, setMsg] = (0, import_react7.useState)("");
  const [term, setTerm] = (0, import_react7.useState)("");
  const top = stack[stack.length - 1];
  const load2 = async (sc, start = 0) => {
    setMsg("Loading\u2026");
    const r = await jfBrowse(sc.view, sc.parent ?? "", sc.term ?? "", start);
    if (!r.ok) {
      setMsg(r.error ?? "Couldn't load");
      return;
    }
    setItems((old) => start ? [...old, ...r.items ?? []] : r.items ?? []);
    setTotal(r.total ?? 0);
    setMsg(r.items?.length || start ? "" : "Nothing here yet.");
  };
  (0, import_react7.useEffect)(() => {
    if (top) load2(top);
    else {
      setItems([]);
      setMsg("");
    }
  }, [stack]);
  const push = (sc) => setStack((s) => [...s, sc]);
  const pop = () => stack.length ? setStack((s) => s.slice(0, -1)) : closeModal?.();
  const play = (id, opts = {}) => {
    closeModal?.();
    playJellyfin(id, opts);
  };
  const open = (it) => {
    if (CONTAINERS.has(it.type)) {
      const playable = ["MusicAlbum", "MusicArtist", "Playlist", "Season"].includes(it.type) ? { id: it.id, label: it.type === "Season" ? "Play season" : "Play all" } : void 0;
      push({ title: it.name, view: "children", parent: it.id, playable });
      return;
    }
    const context = top?.view === "children" && top.parent && it.type !== "Movie" ? top.parent : "";
    if ((it.type === "Movie" || it.type === "Episode") && it.resume > 30) {
      closeModal?.();
      (0, import_ui5.showModal)(/* @__PURE__ */ (0, import_jsx_runtime4.jsx)(ResumeModal, { item: it, context }));
      return;
    }
    play(it.id, { context });
  };
  const row = { width: "100%", marginBottom: 6, textAlign: "left", padding: "8px 12px" };
  const label = (it) => {
    const extra = it.type === "Episode" && it.played ? " \u2713" : "";
    const resume = it.resume > 30 && it.runtime ? ` \xB7 ${Math.round(it.resume / it.runtime * 100)}% watched` : "";
    return /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)(import_jsx_runtime4.Fragment, { children: [
      /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("div", { style: { fontSize: 15, fontWeight: 600, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }, children: [
        it.name,
        extra
      ] }),
      (it.sub || resume) && /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("div", { style: { fontSize: 12, opacity: 0.7 }, children: [
        it.sub,
        resume
      ] })
    ] });
  };
  return /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)(import_ui5.ModalRoot, { closeModal, onCancel: pop, children: [
    /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("div", { style: { fontSize: 22, fontWeight: 600, marginBottom: 12 }, children: top ? top.title : home.title }),
    /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)(import_ui5.Focusable, { style: { display: "flex", flexDirection: "column", maxHeight: "62vh", overflowY: "auto" }, children: [
      stack.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(import_ui5.DialogButton, { style: row, onClick: pop, children: "\u2039 Back" }),
      !top && /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)(import_jsx_runtime4.Fragment, { children: [
        home.entries.map((e) => /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(import_ui5.DialogButton, { style: row, onClick: () => push(e.screen), children: e.label }, e.label)),
        /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("div", { style: { display: "flex", gap: 8, alignItems: "flex-end", marginTop: 6 }, children: [
          /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("div", { style: { flexGrow: 1 }, children: /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(
            import_ui5.TextField,
            {
              label: "Search",
              value: term,
              onChange: (e) => setTerm(e.target.value)
            }
          ) }),
          /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(
            import_ui5.DialogButton,
            {
              style: { width: 110, minWidth: 0 },
              onClick: () => term.trim() && push({ title: `\u201C${term.trim()}\u201D`, view: "search", term }),
              children: "Search"
            }
          )
        ] })
      ] }),
      top?.playable && items.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)(import_ui5.Focusable, { style: { display: "flex", gap: 8, marginBottom: 6 }, "flow-children": "horizontal", children: [
        /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(import_ui5.DialogButton, { style: { flexGrow: 1 }, onClick: () => play(top.playable.id), children: top.playable.label }),
        /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(import_ui5.DialogButton, { style: { flexGrow: 1 }, onClick: () => play(top.playable.id, { shuffle: true }), children: "Shuffle" })
      ] }),
      top && items.map((it) => /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(import_ui5.DialogButton, { style: row, onClick: () => open(it), children: label(it) }, it.id)),
      top && items.length < total && !msg && /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)(import_ui5.DialogButton, { style: row, onClick: () => load2(top, items.length), children: [
        "Show more (",
        total - items.length,
        ")"
      ] })
    ] }),
    msg && /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("div", { style: { opacity: 0.7, fontSize: 14, marginTop: 8 }, children: msg })
  ] });
};
var showJellyfinBrowser = (section) => (0, import_ui5.showModal)(/* @__PURE__ */ (0, import_jsx_runtime4.jsx)(BrowserModal, { section }));
var isJfPage = (url) => /#couchpip-(music|video)$/.test(url);
var openTogetherPage = async () => {
  const cur = getState().url;
  if (isJfPage(cur) && getState().viewMode !== 3 /* Closed */) return cur;
  const r = await jfTogetherUrl();
  if (!r.ok || !r.url) {
    notify(r.error ?? "Set up Jellyfin first");
    return null;
  }
  setState((s) => ({ url: r.url, viewMode: s.viewMode === 3 /* Closed */ ? 2 /* Picture */ : s.viewMode }));
  return r.url;
};
var TogetherModal = ({ closeModal }) => {
  useHidePip();
  const [groups, setGroups] = (0, import_react7.useState)([]);
  const [info, setInfo] = (0, import_react7.useState)(null);
  const [name, setName] = (0, import_react7.useState)("Movie night");
  const [msg, setMsg] = (0, import_react7.useState)("Connecting\u2026");
  const refresh = async () => {
    const i = await jfTogether("info", "", "");
    if (i.ok) setInfo(i.result);
    const r = await jfTogether("list", "", "");
    if (r.ok) {
      setGroups(r.result ?? []);
      setMsg("");
    } else setMsg(r.error ?? "Couldn't reach the server");
  };
  (0, import_react7.useEffect)(() => {
    let timer = null;
    (async () => {
      const u = await openTogetherPage();
      if (!u) {
        setMsg("Set up Jellyfin first.");
        return;
      }
      const r = await jfTogether("info", "", u);
      if (!r.ok) {
        setMsg(r.error ?? "Couldn't open the player");
        return;
      }
      await refresh();
      timer = setInterval(refresh, 3e3);
    })();
    return () => clearInterval(timer);
  }, []);
  const act = async (action, arg = "") => {
    setMsg(action === "leave" ? "Leaving\u2026" : "Joining\u2026");
    const r = await jfTogether(action, arg, "");
    if (!r.ok) {
      setMsg(r.error ?? "That didn't work");
      return;
    }
    setTimeout(() => refresh(), 600);
  };
  const row = { width: "100%", marginBottom: 6, textAlign: "left", padding: "8px 12px" };
  const inGroup = info?.group;
  return /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)(import_ui5.ModalRoot, { closeModal, onCancel: closeModal, children: [
    /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("div", { style: { fontSize: 22, fontWeight: 600, marginBottom: 6 }, children: "Watch together" }),
    /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("div", { style: { fontSize: 13, opacity: 0.75, marginBottom: 12 }, children: "Everyone in a group sees the same thing at the same moment, and anyone can pause, skip or pick what's next. Friends join from their own Jellyfin app or website with SyncPlay." }),
    /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)(import_ui5.Focusable, { style: { display: "flex", flexDirection: "column", maxHeight: "56vh", overflowY: "auto" }, children: [
      inGroup && /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)(import_jsx_runtime4.Fragment, { children: [
        /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("div", { style: { fontSize: 15, marginBottom: 8 }, children: [
          "In ",
          /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("b", { children: inGroup.name }),
          " with ",
          info.people.join(", ") || "just you",
          info.state ? ` \xB7 ${info.state.toLowerCase()}` : ""
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(
          import_ui5.DialogButton,
          {
            style: row,
            onClick: () => {
              closeModal?.();
              showJellyfinBrowser("movies");
            },
            children: "Pick a movie for everyone\u2026"
          }
        ),
        /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(
          import_ui5.DialogButton,
          {
            style: row,
            onClick: () => {
              closeModal?.();
              showJellyfinBrowser("shows");
            },
            children: "Pick a show for everyone\u2026"
          }
        ),
        /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(import_ui5.DialogButton, { style: row, onClick: () => act("leave"), children: "Leave the group" })
      ] }),
      !inGroup && /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)(import_jsx_runtime4.Fragment, { children: [
        groups.map((g) => /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)(import_ui5.DialogButton, { style: row, onClick: () => act("join", g.id), children: [
          /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("div", { style: { fontSize: 15, fontWeight: 600 }, children: [
            "Join ",
            g.name
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("div", { style: { fontSize: 12, opacity: 0.7 }, children: [
            g.people.join(", ") || "Nobody yet",
            " \xB7 ",
            g.state.toLowerCase()
          ] })
        ] }, g.id)),
        /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("div", { style: { display: "flex", gap: 8, alignItems: "flex-end", marginTop: 6 }, children: [
          /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("div", { style: { flexGrow: 1 }, children: /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(
            import_ui5.TextField,
            {
              label: "New group name",
              value: name,
              onChange: (e) => setName(e.target.value)
            }
          ) }),
          /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(import_ui5.DialogButton, { style: { width: 150, minWidth: 0 }, onClick: () => act("create", name.trim() || "Movie night"), children: "Start group" })
        ] })
      ] })
    ] }),
    (msg || info?.note) && /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("div", { style: { opacity: 0.7, fontSize: 14, marginTop: 8 }, children: msg || info?.note })
  ] });
};
var showTogether = () => (0, import_ui5.showModal)(/* @__PURE__ */ (0, import_jsx_runtime4.jsx)(TogetherModal, {}));
var nowListeners = /* @__PURE__ */ new Set();
var NowPlaying = () => {
  const [now, setNow] = (0, import_react7.useState)(null);
  (0, import_react7.useEffect)(() => {
    let stop = false;
    const tick = async () => {
      if (getState().viewMode === 3 /* Closed */ || !/#couchpip-(music|video)$/.test(getState().url)) {
        setNow(null);
        return;
      }
      const r = await jfControl("status");
      if (!stop) setNow(r.ok && r.result ? r.result : null);
    };
    tick();
    const t = setInterval(tick, 2e3);
    nowListeners.add(tick);
    return () => {
      stop = true;
      clearInterval(t);
      nowListeners.delete(tick);
    };
  }, []);
  const together = now?.together?.group ? now.together : null;
  if (!now || !now.kind && !now.error && !together) return null;
  const act = async (a) => {
    const done = await jfControl(a);
    const m = done.ok && typeof done.result === "string" ? /Volume (\d+)%/.exec(done.result) : null;
    if (m) setState({ volume: Math.min(1, Number(m[1]) / 100) });
    const r = await jfControl("status");
    setNow(r.ok && r.result ? r.result : null);
  };
  const btn = { minWidth: 0, flex: 1, padding: "6px 0", display: "flex", justifyContent: "center" };
  return /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)(import_jsx_runtime4.Fragment, { children: [
    together && /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(import_ui5.PanelSectionRow, { children: /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("div", { style: { fontSize: 12, padding: "0 4px", color: "#cba6f7" }, children: [
      /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(FaUserFriends, { style: { marginRight: 6 } }),
      "Together in ",
      together.group.name,
      ": ",
      together.people.join(", "),
      together.note ? ` \xB7 ${together.note}` : ""
    ] }) }),
    now.kind && /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(import_ui5.PanelSectionRow, { children: /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("div", { style: { fontSize: 13, lineHeight: 1.35, padding: "0 4px" }, children: [
      /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("div", { style: { fontWeight: 600, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }, children: now.title }),
      /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("div", { style: { opacity: 0.7 }, children: [
        now.sub ? `${now.sub} \xB7 ` : "",
        time(now.pos ?? 0),
        " / ",
        time(now.dur ?? 0),
        (now.count ?? 0) > 1 ? ` \xB7 ${(now.index ?? 0) + 1} of ${now.count}` : ""
      ] }),
      now.told && /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("div", { style: { fontSize: 11, opacity: now.told.endsWith("OK") ? 0.5 : 0.9, color: now.told.endsWith("OK") ? void 0 : "#f38ba8" }, children: [
        "Told Jellyfin: ",
        now.told
      ] })
    ] }) }),
    now.kind && /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(import_ui5.PanelSectionRow, { children: /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)(import_ui5.Focusable, { style: { display: "flex", gap: 6 }, "flow-children": "horizontal", children: [
      /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(import_ui5.DialogButton, { style: btn, onClick: () => act("prev"), children: /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(FaStepBackward, {}) }),
      /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(import_ui5.DialogButton, { style: btn, onClick: () => act("toggle"), children: now.playing ? /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(FaPause, {}) : /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(FaPlay, {}) }),
      /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(import_ui5.DialogButton, { style: btn, onClick: () => act("next"), children: /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(FaStepForward, {}) }),
      /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(import_ui5.DialogButton, { style: btn, onClick: () => act("stop"), children: /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(FaStop, {}) })
    ] }) }),
    now.kind && /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(import_ui5.PanelSectionRow, { children: /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)(import_ui5.Focusable, { style: { display: "flex", gap: 6, alignItems: "center" }, "flow-children": "horizontal", children: [
      /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(import_ui5.DialogButton, { style: btn, onClick: () => act("volDown"), children: /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(FaVolumeDown, {}) }),
      /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("div", { style: { flex: 1, textAlign: "center", fontSize: 13, color: (now.volume ?? 100) > 100 ? "#cba6f7" : void 0 }, children: [
        now.volume ?? 100,
        "%",
        (now.volume ?? 100) > 100 ? " boost" : ""
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(import_ui5.DialogButton, { style: btn, onClick: () => act("volUp"), children: /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(FaVolumeUp, {}) })
    ] }) }),
    now.error && /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(import_ui5.PanelSectionRow, { children: /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("div", { style: { fontSize: 12, opacity: 0.75, padding: "0 4px" }, children: now.error }) })
  ] });
};
var JellyfinSection = () => {
  const st = useJfStatus();
  if (!st) return null;
  if (!st.ready) {
    return /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(import_ui5.PanelSection, { title: "Jellyfin", children: /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(import_ui5.PanelSectionRow, { children: /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(import_ui5.ButtonItem, { layout: "below", description: "Play your movies and shows in the picture", onClick: showJellyfinSetup, children: "Who's watching?" }) }) });
  }
  return /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)(import_ui5.PanelSection, { title: "Jellyfin", children: [
    /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(NowPlaying, {}),
    /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(import_ui5.PanelSectionRow, { children: /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(import_ui5.ButtonItem, { layout: "below", onClick: () => showJellyfinBrowser("movies"), children: "Movies\u2026" }) }),
    /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(import_ui5.PanelSectionRow, { children: /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(import_ui5.ButtonItem, { layout: "below", onClick: () => showJellyfinBrowser("shows"), children: "TV shows\u2026" }) }),
    /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(import_ui5.PanelSectionRow, { children: /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)(import_ui5.ButtonItem, { layout: "below", description: "Watch in sync with a friend (Jellyfin SyncPlay)", onClick: showTogether, children: [
      /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(FaUserFriends, { style: { marginRight: 8 } }),
      "Watch together\u2026"
    ] }) }),
    /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(import_ui5.PanelSectionRow, { children: /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(
      import_ui5.ButtonItem,
      {
        layout: "below",
        description: `Watching as ${st.user} on ${st.serverName || st.server}`,
        onClick: async () => {
          const r = await jfLogout();
          statusCache = r;
          statusListeners.forEach((l) => l(r));
          showJellyfinSetup();
        },
        children: "Switch person\u2026"
      }
    ) })
  ] });
};

// src/remote.tsx
var import_ui6 = __toESM(require_ui(), 1);
var import_react8 = __toESM(require_react(), 1);
var import_jsx_runtime5 = __toESM(require_jsx_runtime(), 1);
var GUIDE = [
  ["D-pad", "Move highlight"],
  ["A", "Select / click"],
  ["B", "Exit remote"],
  ["X", "Play / pause"],
  ["Y", "Type text"],
  ["L1 / R1", "Back / ahead 10s"],
  ["L2 / R2", "Volume"],
  ["View", "Browser back"],
  ["Menu", "Fill window / full page"],
  ["Right pad / stick", "Mouse"],
  ["Right pad click", "Click"],
  ["Left pad", "Scroll"]
];
var bit = (value, n) => Math.floor(Number(value) / 2 ** n) % 2 === 1;
var PAD_RANGE = 65536;
var PAD_SPEED = 0.9;
var SCROLL_SPEED = 2;
var ASPECT_FIX = 16 / 9;
var padStats = {
  state: 0,
  // controller state packets from Steam
  stateWithPads: 0,
  // packets with trackpad movement or touch
  last: "",
  wheel: 0,
  // DOM scroll-wheel events
  mouse: 0,
  // DOM mouse movement events
  clicks: 0,
  buttons: [],
  // recent button codes we didn't otherwise use
  sent: 0,
  // pointer commands sent to the page
  error: "",
  api: "",
  // which Steam input channel is in use
  analog: {},
  // analog messages per source
  analogLast: "",
  hid: null
  // direct controller reading (backend)
};
var findSteamInput = () => {
  const candidates = [];
  try {
    candidates.push((0, eval)("typeof SteamClient !== 'undefined' ? SteamClient : undefined"));
  } catch {
  }
  candidates.push(globalThis.SteamClient, window.SteamClient, getMainWindow()?.SteamClient);
  for (const c of candidates) if (c?.Input) return c.Input;
  return null;
};
var SRC_LEFT_PAD = 1;
var SRC_RIGHT_PAD = 2;
var SRC_RIGHT_STICK = 12;
var usePadMouse = () => {
  (0, import_react8.useEffect)(() => {
    const acc = { dx: 0, dy: 0, wheel: 0, click: false };
    let right = null;
    let left = null;
    let rightClickDown = false;
    let stick = { x: 0, y: 0 };
    let inflight = false;
    const cleanups = [];
    const input = findSteamInput();
    const apis = [];
    if (input?.RegisterForControllerStateChanges) {
      apis.push("state");
      const reg = input.RegisterForControllerStateChanges((changes) => {
        for (const c of changes) {
          padStats.state++;
          const b = c.ulButtons;
          const rx = c.sRightPadX ?? 0, ry = c.sRightPadY ?? 0;
          const lx = c.sLeftPadX ?? 0, ly = c.sLeftPadY ?? 0;
          const rTouch = bit(b, 20) || rx !== 0 || ry !== 0;
          const lTouch = bit(b, 19) || lx !== 0 || ly !== 0;
          if (rTouch || lTouch) {
            padStats.stateWithPads++;
            padStats.last = `R ${rx},${ry} L ${lx},${ly} btn ${Number(b).toString(16)}`;
          }
          if (rTouch) {
            if (right) {
              const dx = (rx - right.x) / PAD_RANGE;
              const dy = (ry - right.y) / PAD_RANGE;
              if (Math.abs(dx) < 0.25 && Math.abs(dy) < 0.25) {
                acc.dx += dx * PAD_SPEED;
                acc.dy -= dy * PAD_SPEED * ASPECT_FIX;
              }
            }
            right = { x: rx, y: ry };
          } else {
            right = null;
          }
          if (lTouch) {
            if (left) {
              const dy = (ly - left.y) / PAD_RANGE;
              if (Math.abs(dy) < 0.25) acc.wheel -= dy * SCROLL_SPEED;
            }
            left = { x: lx, y: ly };
          } else {
            left = null;
          }
          const click2 = bit(b, 18);
          if (click2 && !rightClickDown) acc.click = true;
          rightClickDown = click2;
          stick = { x: (c.sRightStickX ?? 0) / 32767, y: (c.sRightStickY ?? 0) / 32767 };
        }
      });
      cleanups.push(() => reg?.unregister?.());
    }
    if (input?.RegisterForControllerAnalogInputMessages) {
      apis.push("analog");
      const lastPad = {};
      const norm = (v) => Math.abs(v) > 1.5 ? v / 32767 : v;
      const reg = input.RegisterForControllerAnalogInputMessages((msgs) => {
        const now = Date.now();
        for (const m of msgs) {
          const src = m.nA;
          const x = norm(m.x ?? 0), y = norm(m.y ?? 0);
          padStats.analog[src] = (padStats.analog[src] ?? 0) + 1;
          padStats.analogLast = `${src}: ${x.toFixed(2)},${y.toFixed(2)}`;
          if (src === SRC_RIGHT_PAD || src === SRC_LEFT_PAD) {
            const prev = lastPad[src];
            if (prev && now - prev.at < 150 && (x !== 0 || y !== 0)) {
              const dx = (x - prev.x) / 2, dy = (y - prev.y) / 2;
              if (Math.abs(dx) < 0.25 && Math.abs(dy) < 0.25) {
                if (src === SRC_RIGHT_PAD) {
                  acc.dx += dx * PAD_SPEED;
                  acc.dy -= dy * PAD_SPEED * ASPECT_FIX;
                } else {
                  acc.wheel -= dy * SCROLL_SPEED;
                }
              }
            }
            lastPad[src] = x !== 0 || y !== 0 ? { x, y, at: now } : null;
          } else if (src === SRC_RIGHT_STICK) {
            stick = { x, y };
          }
        }
      });
      cleanups.push(() => reg?.unregister?.());
      if (input.EnableControllerAnalogInputMessages) {
        try {
          input.EnableControllerAnalogInputMessages(true);
          apis[apis.length - 1] = "analog (on)";
          cleanups.push(() => {
            try {
              input.EnableControllerAnalogInputMessages(false);
            } catch {
            }
          });
        } catch (e) {
          padStats.error = `couldn't switch on analog input: ${e}`;
        }
      }
    }
    padStats.api = apis.join("+") || "none";
    if (!apis.length) {
      const names = input ? Object.keys(Object.getPrototypeOf(input) ?? {}).concat(Object.keys(input)) : [];
      const reg = names.filter((n) => /Register.*(Controller|Input|Touch)/.test(n));
      padStats.error = input ? `no controller channel; Input has: ${reg.slice(0, 12).join(", ") || "(none listed)"}` : "Steam Input API not found";
    }
    const win = getMainWindow();
    if (win) {
      const onWheel = (e) => {
        padStats.wheel++;
        const px = e.deltaMode === 1 ? e.deltaY * 40 : e.deltaMode === 2 ? e.deltaY * win.innerHeight : e.deltaY;
        acc.wheel += px / win.innerHeight;
      };
      const onMove = (e) => {
        if (!e.movementX && !e.movementY) return;
        padStats.mouse++;
        acc.dx += e.movementX / win.innerWidth;
        acc.dy += e.movementY / win.innerHeight;
      };
      const onDown = (e) => {
        if (e.button !== 0) return;
        padStats.clicks++;
        acc.click = true;
      };
      win.addEventListener("wheel", onWheel, { passive: true, capture: true });
      win.addEventListener("mousemove", onMove, { capture: true });
      win.addEventListener("mousedown", onDown, { capture: true });
      cleanups.push(() => {
        win.removeEventListener("wheel", onWheel, { capture: true });
        win.removeEventListener("mousemove", onMove, { capture: true });
        win.removeEventListener("mousedown", onDown, { capture: true });
      });
    }
    padsStart().then((st) => padStats.hid = st).catch(() => void 0);
    const hidPoll = setInterval(() => {
      padsStatus().then((st) => padStats.hid = st).catch(() => void 0);
    }, 1e3);
    cleanups.push(() => {
      clearInterval(hidPoll);
      padsStop().catch(() => void 0);
    });
    const timer = setInterval(() => {
      const mag = Math.hypot(stick.x, stick.y);
      const deadzone = 0.2;
      if (mag > deadzone) {
        const k = ((mag - deadzone) / (1 - deadzone)) ** 2 * 0.02 / mag;
        acc.dx += stick.x * k;
        acc.dy -= stick.y * k * ASPECT_FIX;
      }
      if ((padStats.hid?.reports ?? 0) > 0) {
        acc.dx = acc.dy = acc.wheel = 0;
      }
      const moved = Math.abs(acc.dx) + Math.abs(acc.dy) > 5e-4;
      const scrolled = Math.abs(acc.wheel) > 2e-3;
      if (!moved && !scrolled && !acc.click || inflight) return;
      const send = { ...acc };
      acc.dx = acc.dy = acc.wheel = 0;
      acc.click = false;
      inflight = true;
      padStats.sent++;
      pointer(send.dx, send.dy, scrolled ? send.wheel : 0, send.click).then((r) => {
        padStats.error = r.ok ? "" : r.error ?? "";
      }).catch((e) => {
        padStats.error = String(e);
      }).finally(() => {
        inflight = false;
      });
    }, 33);
    cleanups.push(() => clearInterval(timer));
    return () => cleanups.forEach((f) => f());
  }, []);
};
var clickAtCursor = () => {
  padStats.sent++;
  return pointer(0, 0, 0, true).then((r) => {
    padStats.error = r.ok ? "" : r.error ?? "";
  });
};
var PadReadout = () => {
  const [, tick] = (0, import_react8.useState)(0);
  (0, import_react8.useEffect)(() => {
    const t = setInterval(() => tick((n) => n + 1), 500);
    return () => clearInterval(t);
  }, []);
  const p = padStats;
  return /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)("div", { style: { fontSize: 11, opacity: 0.55, marginTop: 4, fontFamily: "monospace", wordBreak: "break-all" }, children: [
    p.hid ? `controller: ${p.hid.devices} dev \xB7 ${p.hid.reports} reports \xB7 ${p.hid.touches} touch \xB7 ${p.hid.sent} sent${p.hid.error ? " \xB7 " + p.hid.error : ""} \xB7 ` : "controller: \u2026 \xB7 ",
    "input: ",
    p.api || "\u2026",
    " \xB7 pads: state ",
    p.state,
    " (touch ",
    p.stateWithPads,
    ") \xB7 analog",
    " ",
    Object.entries(p.analog).map(([k, v]) => `${k}:${v}`).join(" ") || 0,
    p.analogLast ? ` (${p.analogLast})` : "",
    " \xB7 wheel ",
    p.wheel,
    " \xB7 mouse ",
    p.mouse,
    " \xB7 clicks ",
    p.clicks,
    " \xB7 sent ",
    p.sent,
    p.buttons.length ? ` \xB7 buttons ${p.buttons.join(",")}` : "",
    p.last ? ` \xB7 ${p.last}` : "",
    p.error ? ` \xB7 ${p.error}` : ""
  ] });
};
var RemoteModal = ({ closeModal }) => {
  const [status2, setStatus] = (0, import_react8.useState)("Connecting to the page\u2026");
  const busy = (0, import_react8.useRef)(false);
  const guideRef = (0, import_react8.useRef)(null);
  (0, import_react8.useEffect)(() => {
    const measure = () => {
      const top = guideRef.current?.getBoundingClientRect().top;
      if (top && top > 0 && Math.abs(top - (getState().remoteGuideTop ?? 0)) > 2) {
        setState({ remoteGuideTop: Math.round(top) });
      }
    };
    measure();
    const t = setInterval(measure, 500);
    return () => {
      clearInterval(t);
      setState({ remoteGuideTop: null });
    };
  }, []);
  usePadMouse();
  (0, import_react8.useEffect)(() => {
    setState((s) => ({
      previousMode: s.viewMode === 4 /* Remote */ || s.viewMode === 3 /* Closed */ ? 2 /* Picture */ : s.viewMode,
      viewMode: 4 /* Remote */,
      visible: true
    }));
    ensureAttached(getState().url).then(
      (r) => setStatus(r.ok ? "Ready. Use the D-pad to move around the page." : `Can't control this page: ${r.error}`)
    );
    return () => setState((s) => ({ viewMode: s.previousMode, visible: true }));
  }, []);
  const run = async (action, label) => {
    if (busy.current) return null;
    busy.current = true;
    try {
      const r = await withPage(getState().url, action);
      if (r.ok) {
        const text = label ? label(r.result) : typeof r.result === "string" ? r.result : "";
        if (text) setStatus(text);
      } else {
        setStatus(r.error ?? "Something went wrong");
      }
      return r;
    } finally {
      busy.current = false;
    }
  };
  const typeText = () => showTypeModal(async (text, enter) => {
    if (text) await run(() => insertText(text));
    if (enter) await run(() => key("Enter"));
  });
  const onButtonDown = (e) => {
    switch (e.detail.button) {
      case import_ui6.GamepadButton.DIR_UP:
        run(() => nav("up"));
        break;
      case import_ui6.GamepadButton.DIR_DOWN:
        run(() => nav("down"));
        break;
      case import_ui6.GamepadButton.DIR_LEFT:
        run(() => nav("left"));
        break;
      case import_ui6.GamepadButton.DIR_RIGHT:
        run(() => nav("right"));
        break;
      case import_ui6.GamepadButton.SECONDARY:
        run(() => media("toggle", 0));
        break;
      case import_ui6.GamepadButton.OPTIONS:
        typeText();
        break;
      case import_ui6.GamepadButton.BUMPER_LEFT:
        run(() => media("seek", -10));
        break;
      case import_ui6.GamepadButton.BUMPER_RIGHT:
        run(() => media("seek", 10));
        break;
      case import_ui6.GamepadButton.TRIGGER_LEFT:
        run(() => changeVolume(-0.1));
        break;
      case import_ui6.GamepadButton.TRIGGER_RIGHT:
        run(() => changeVolume(0.1));
        break;
      case import_ui6.GamepadButton.SELECT:
        run(() => back());
        break;
      case import_ui6.GamepadButton.START:
        run(() => media("fill", 0));
        break;
      case 22:
        padStats.clicks++;
        clickAtCursor();
        break;
      default:
        if (e.detail.button > import_ui6.GamepadButton.CANCEL) {
          padStats.buttons = [...padStats.buttons.slice(-5), e.detail.button];
        }
        return;
    }
  };
  const onActivate = async () => {
    const r = await run(() => click(), (res) => res === "editable" ? "Text box selected" : res);
    if (r?.ok && r.result === "editable") typeText();
  };
  return /* @__PURE__ */ (0, import_jsx_runtime5.jsx)(import_ui6.ModalRoot, { closeModal, onCancel: closeModal, children: /* @__PURE__ */ (0, import_jsx_runtime5.jsx)(
    import_ui6.Focusable,
    {
      noFocusRing: true,
      onActivate,
      onButtonDown,
      onOKActionDescription: "Select",
      onCancelActionDescription: "Exit remote",
      onSecondaryActionDescription: "Play / pause",
      onOptionsActionDescription: "Type",
      style: { height: "68vh", display: "flex", flexDirection: "column", justifyContent: "flex-end" },
      children: /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)("div", { ref: guideRef, children: [
        /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("div", { style: { fontSize: 15, marginBottom: 6, color: "#dcdedf" }, children: status2 }),
        /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("div", { style: { display: "flex", flexWrap: "wrap", gap: "2px 14px", fontSize: 12, opacity: 0.75 }, children: GUIDE.map(([button, action]) => /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)("span", { children: [
          /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("b", { children: button }),
          " ",
          action
        ] }, button)) }),
        getState().showDiagnostics && /* @__PURE__ */ (0, import_jsx_runtime5.jsx)(PadReadout, {})
      ] })
    }
  ) });
};
var showRemote = () => (0, import_ui6.showModal)(/* @__PURE__ */ (0, import_jsx_runtime5.jsx)(RemoteModal, {}));

// src/forgejo.tsx
var import_ui7 = __toESM(require_ui(), 1);
var import_react9 = __toESM(require_react(), 1);
var import_jsx_runtime6 = __toESM(require_jsx_runtime(), 1);
var checkCall = callable("forgejo_check");
var getSettingsCall = callable("forgejo_get_settings");
var setSettingsCall = callable(
  "forgejo_set_settings"
);
var status = null;
var checking = false;
var listeners2 = /* @__PURE__ */ new Set();
var emit = () => listeners2.forEach((l) => l());
var useForgejo = () => {
  const [, force] = (0, import_react9.useState)(0);
  (0, import_react9.useEffect)(() => {
    const l = () => force((n) => n + 1);
    listeners2.add(l);
    return () => {
      listeners2.delete(l);
    };
  }, []);
  return { status, checking };
};
var checkForgejo = async () => {
  checking = true;
  emit();
  try {
    status = await checkCall();
  } catch (e) {
    status = status ? { ...status, error: String(e) } : null;
  } finally {
    checking = false;
    emit();
  }
  return status;
};
var isValidUpdate = (u) => !!u && typeof u.version === "string" && /^\d{1,4}\.\d{1,4}\.\d{1,4}$/.test(u.version) && typeof u.zip === "string" && /^https?:\/\//.test(u.zip) && typeof u.sha256 === "string" && /^[0-9a-f]{64}$/.test(u.sha256);
var installForgejoUpdate = (name, u) => {
  if (!isValidUpdate(u)) return Promise.reject(new Error("invalid update"));
  const backend = window.DeckyBackend;
  return backend.call("utilities/install_plugin", u.zip, name, u.version, u.sha256, 2);
};
var inGame = () => {
  try {
    return !!import_ui7.Router.MainRunningApp;
  } catch {
    return false;
  }
};
var startForgejoChecks = () => {
  let toasted = "";
  let prompted = "";
  const run = async () => {
    const s = await checkForgejo();
    const u = s?.update;
    if (!s || !u) return;
    if (s.auto && !inGame() && prompted !== u.version) {
      prompted = u.version;
      installForgejoUpdate(s.name, u).catch((e) => console.warn(`${s.name}: update failed`, e));
    } else if (toasted !== u.version) {
      toasted = u.version;
      toaster.toast({
        title: `${s.name} ${u.version} is available`,
        body: `Open ${s.name} in the Quick Access Menu to update.`
      });
    }
  };
  const first = setTimeout(run, 2e4);
  const every = setInterval(run, 3 * 60 * 60 * 1e3);
  return () => {
    clearTimeout(first);
    clearInterval(every);
  };
};
var ServerModal = ({ closeModal, initial }) => {
  const [url, setUrl] = (0, import_react9.useState)(initial.url);
  const [owner, setOwner] = (0, import_react9.useState)(initial.owner);
  const [error, setError] = (0, import_react9.useState)("");
  return /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)(
    import_ui7.ConfirmModal,
    {
      strTitle: "Forgejo server",
      strOKButtonText: "Save",
      onCancel: closeModal,
      onOK: async () => {
        const r = await setSettingsCall(url, owner, initial.auto);
        if (!r.ok) {
          setError(r.error || "Couldn't save");
          toaster.toast({ title: "Forgejo server not saved", body: r.error || "Couldn't save" });
          return;
        }
        closeModal?.();
        checkForgejo();
      },
      children: [
        /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("div", { style: { marginBottom: 8 }, children: "Shared by all your plugins. The repos need to be public on Forgejo." }),
        /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(import_ui7.TextField, { label: "Address", description: "e.g. http://192.168.1.10:3000", value: url, onChange: (e) => setUrl(e.target.value) }),
        /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(import_ui7.TextField, { label: "Owner", description: "Forgejo user or org that holds the plugin repos", value: owner, onChange: (e) => setOwner(e.target.value) }),
        error && /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("div", { style: { color: "#f38ba8", marginTop: 8 }, children: error })
      ]
    }
  );
};
var openServerModal = async () => {
  const initial = await getSettingsCall();
  (0, import_ui7.showModal)(/* @__PURE__ */ (0, import_jsx_runtime6.jsx)(ServerModal, { initial }));
};
var ForgejoUpdatesSection = () => {
  const { status: s, checking: busy } = useForgejo();
  (0, import_react9.useEffect)(() => {
    if (!status) checkForgejo();
  }, []);
  const line = busy ? "Checking\u2026" : !s ? "" : s.error ? s.error : s.update ? `${s.update.version} is ready` : s.latest ? "Up to date" : "";
  return /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)(import_ui7.PanelSection, { title: "Updates", children: [
    /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(import_ui7.PanelSectionRow, { children: /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(import_ui7.Field, { label: `Version ${s?.current ?? ""}`, description: line }) }),
    s?.update && /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(import_ui7.PanelSectionRow, { children: /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)(import_ui7.ButtonItem, { layout: "below", onClick: () => installForgejoUpdate(s.name, s.update), children: [
      "\u2B06 Update to ",
      s.update.version
    ] }) }),
    /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(import_ui7.PanelSectionRow, { children: /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(import_ui7.ButtonItem, { layout: "below", disabled: busy, onClick: () => checkForgejo(), children: "Check for updates" }) }),
    /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(import_ui7.PanelSectionRow, { children: /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(
      import_ui7.ToggleField,
      {
        label: "Update automatically",
        description: "Opens Decky's install prompt when a new version is found (not during a game)",
        checked: s?.auto ?? true,
        onChange: async (v) => {
          await setSettingsCall(s?.url ?? "", s?.owner ?? "", v);
          checkForgejo();
        }
      }
    ) }),
    /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(import_ui7.PanelSectionRow, { children: /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(import_ui7.ButtonItem, { layout: "below", onClick: openServerModal, children: "Forgejo server\u2026" }) })
  ] });
};

// src/settings.tsx
var import_jsx_runtime7 = __toESM(require_jsx_runtime(), 1);
var nearestIndex = (list, v) => list.reduce((best, item, i) => Math.abs(item.value - v) < Math.abs(list[best].value - v) ? i : best, 0);
var GRID = [
  [7 /* TopLeft */, 0 /* Top */, 1 /* TopRight */],
  [6 /* Left */, 8 /* Center */, 2 /* Right */],
  [5 /* BottomLeft */, 4 /* Bottom */, 3 /* BottomRight */]
];
var PositionGrid = () => {
  const s = useStore();
  const [fx, fy] = placeOf(s);
  const current = spotAt(fx, fy);
  return /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("div", { style: { width: "100%" }, children: [
    /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("div", { style: { fontSize: 14, marginBottom: 6 }, children: [
      "Position: ",
      /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("b", { children: current !== null ? POSITION_LABELS[current] : "Custom" })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(
      import_ui8.Focusable,
      {
        "flow-children": "grid",
        style: {
          display: "grid",
          gridTemplateColumns: "1fr 1fr 1fr",
          gap: 4,
          aspectRatio: "16 / 9",
          padding: 4,
          borderRadius: 6,
          border: "2px solid rgba(255,255,255,0.25)",
          background: "rgba(0,0,0,0.25)"
        },
        children: GRID.flat().map((p) => /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(
          import_ui8.DialogButton,
          {
            onClick: () => setState({ position: p, posX: POSITION_XY[p][0], posY: POSITION_XY[p][1] }),
            style: {
              minWidth: 0,
              minHeight: 0,
              height: "100%",
              padding: 0,
              background: p === current ? "#1a9fff" : void 0,
              color: p === current ? "#fff" : void 0
            },
            children: p === current ? "\u25A0" : ""
          },
          p
        ))
      }
    ),
    /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("div", { style: { fontSize: 11, opacity: 0.6, marginTop: 4 }, children: "If the picture would be under this menu, it slides aside until you close the menu." })
  ] });
};
var iconButton = { minWidth: 0, padding: "10px 0", flex: 1, display: "flex", justifyContent: "center" };
var MediaRow = () => {
  const [msg, setMsg] = (0, import_react10.useState)("");
  const act = async (action, amount = 0) => {
    const r = await withPage(
      getState().url,
      () => action === "volume" ? changeVolume(amount) : media(action, amount)
    );
    setMsg(r.ok ? String(r.result ?? "") : r.error ?? "");
  };
  return /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)(import_jsx_runtime7.Fragment, { children: [
    /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(import_ui8.PanelSectionRow, { children: /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)(import_ui8.Focusable, { style: { display: "flex", gap: 6 }, "flow-children": "horizontal", children: [
      /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(import_ui8.DialogButton, { style: iconButton, onClick: () => act("seek", -10), children: /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(FaBackward, {}) }),
      /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(import_ui8.DialogButton, { style: iconButton, onClick: () => act("toggle"), children: /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(FaPlay, {}) }),
      /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(import_ui8.DialogButton, { style: iconButton, onClick: () => act("seek", 10), children: /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(FaForward, {}) }),
      /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(import_ui8.DialogButton, { style: iconButton, onClick: () => act("volume", -0.1), children: /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(FaVolumeDown, {}) }),
      /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(import_ui8.DialogButton, { style: iconButton, onClick: () => act("volume", 0.1), children: /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(FaVolumeUp, {}) }),
      /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(import_ui8.DialogButton, { style: iconButton, onClick: () => act("fill"), children: /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(FaExpand, {}) })
    ] }) }),
    msg && /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(import_ui8.PanelSectionRow, { children: /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("div", { style: { fontSize: 12, opacity: 0.7, padding: "0 4px" }, children: msg }) })
  ] });
};
var Diagnostics = () => {
  const s = useStore();
  const [targets, setTargets] = (0, import_react10.useState)("");
  const [shot, setShot] = (0, import_react10.useState)("");
  const screen = getScreen();
  return /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)(import_ui8.PanelSection, { title: "Diagnostics", children: [
    /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(import_ui8.PanelSectionRow, { children: /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("div", { style: { fontSize: 12, lineHeight: 1.5, wordBreak: "break-all" }, children: [
      "Screen: ",
      screen.width,
      "\xD7",
      screen.height,
      " CSS px, scale ",
      screen.dpr,
      screen.detected ? "" : " (not detected, using Steam Deck size)",
      /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("br", {}),
      "PiP bounds: ",
      lastBounds ? `${lastBounds.x},${lastBounds.y} ${lastBounds.width}\xD7${lastBounds.height}` : "none",
      /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("br", {}),
      "Over games: ",
      compositionMethod,
      /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("br", {}),
      "Page: ",
      s.url
    ] }) }),
    /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(import_ui8.PanelSectionRow, { children: /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(
      import_ui8.ToggleField,
      {
        label: "Use device pixels",
        description: "Turn on if the picture is the wrong size or in the wrong place.",
        checked: s.useDevicePixels,
        onChange: (v) => setState({ useDevicePixels: v })
      }
    ) }),
    /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(import_ui8.PanelSectionRow, { children: /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(
      import_ui8.ButtonItem,
      {
        layout: "below",
        onClick: async () => {
          const r = await listTargets();
          if (!r.ok) return setTargets(r.error ?? "error");
          setTargets(
            (r.targets ?? []).filter((t) => t.type === "page").map((t) => `${t.id === r.attached ? "\u25B6 " : ""}${t.title || "(no title)"} \u2014 ${t.url}`).join("\n")
          );
        },
        children: "List browser pages"
      }
    ) }),
    /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(import_ui8.PanelSectionRow, { children: /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(
      import_ui8.ButtonItem,
      {
        layout: "below",
        onClick: async () => {
          const r = await withPage(getState().url, () => fillStatus());
          setTargets(r.ok ? JSON.stringify(r.result, null, 1) : r.error ?? "error");
        },
        children: "Check video fill"
      }
    ) }),
    /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(import_ui8.PanelSectionRow, { children: /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(
      import_ui8.ButtonItem,
      {
        layout: "below",
        description: "Shows what the browser itself is drawing in the picture",
        onClick: async () => {
          setShot("");
          setTargets("Taking snapshot\u2026");
          const r = await withPage(getState().url, () => snapshot());
          if (r.ok && r.result) {
            setShot(r.result);
            setTargets("");
          } else setTargets(r.error ?? "Snapshot failed");
        },
        children: "Snapshot page"
      }
    ) }),
    shot && /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(import_ui8.PanelSectionRow, { children: /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("img", { src: shot, style: { width: "100%", border: "1px solid rgba(255,255,255,0.3)" } }) }),
    /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(import_ui8.PanelSectionRow, { children: /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(
      import_ui8.ButtonItem,
      {
        layout: "below",
        description: "Can Steam's browser play paid streaming services?",
        onClick: async () => {
          setTargets("Checking\u2026");
          const r = await withPage(getState().url, () => drmCheck());
          setTargets(r.ok ? String(r.result) : r.error ?? "error");
        },
        children: "Check video protection (DRM)"
      }
    ) }),
    /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(import_ui8.PanelSectionRow, { children: /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(import_ui8.ButtonItem, { layout: "below", onClick: () => setTargets(viewFunctions()), children: "Browser view functions" }) }),
    /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(import_ui8.PanelSectionRow, { children: /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(
      import_ui8.ButtonItem,
      {
        layout: "below",
        onClick: () => {
          const input = findSteamInput();
          if (!input) return setTargets("Steam Input API not found");
          const names = /* @__PURE__ */ new Set();
          for (let o = input; o && o !== Object.prototype; o = Object.getPrototypeOf(o)) {
            Object.getOwnPropertyNames(o).forEach((n) => names.add(n));
          }
          const list = [...names].filter((n) => /Register|Controller|Pad|Touch|Analog|State/i.test(n)).sort();
          setTargets(`Steam Input functions (${list.length}):
` + list.join("\n"));
        },
        children: "Steam input functions"
      }
    ) }),
    /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(import_ui8.PanelSectionRow, { children: /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(
      import_ui8.ButtonItem,
      {
        layout: "below",
        onClick: async () => {
          const r = await listInputDevices();
          if (!r.ok) return setTargets(r.error ?? "error");
          const lines = (r.devices ?? []).map(
            (d) => `${d.name} [${d.events.join(",")}]${d.readable.length ? " readable" : ""}${d.abs && d.abs !== "0" ? " abs=" + d.abs : ""}`
          );
          const hid = (r.hidraw ?? []).map((h) => `${h.dev}${h.readable ? " readable" : ""}`).join(", ");
          setTargets(`user: ${r.user}
${lines.join("\n")}
hidraw: ${hid || "none"}`);
        },
        children: "Controller devices"
      }
    ) }),
    /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(import_ui8.PanelSectionRow, { children: /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(
      import_ui8.ToggleField,
      {
        label: "Safe mode",
        description: "Don't change the page at all (no scrollbar hiding, fill or mouse). Reloads the page.",
        checked: s.safe,
        onChange: (v) => setState({ safe: v })
      }
    ) }),
    targets && /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(import_ui8.PanelSectionRow, { children: /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("div", { style: { fontSize: 11, whiteSpace: "pre-wrap", wordBreak: "break-all", opacity: 0.8 }, children: targets }) })
  ] });
};
var Settings = () => {
  const s = useStore();
  const open = s.viewMode !== 3 /* Closed */;
  (0, import_react10.useEffect)(() => {
    setState({ visible: true });
  }, []);
  if (!open) {
    return /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)(import_jsx_runtime7.Fragment, { children: [
      /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)(import_ui8.PanelSection, { children: [
        /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(import_ui8.PanelSectionRow, { children: /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)(import_ui8.ButtonItem, { layout: "below", onClick: () => setState({ viewMode: 2 /* Picture */, visible: true }), children: [
          /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(FaTv, { style: { marginRight: 8 } }),
          "Open ",
          hostOf(s.url)
        ] }) }),
        /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(import_ui8.PanelSectionRow, { children: /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(import_ui8.ButtonItem, { layout: "below", onClick: showSourcesModal, children: "Choose what to watch\u2026" }) })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(JellyfinSection, {}),
      /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(ForgejoUpdatesSection, {})
    ] });
  }
  const marginIndex = nearestIndex(MARGINS, s.margin);
  return /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)(import_jsx_runtime7.Fragment, { children: [
    /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)(import_ui8.PanelSection, { children: [
      /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(import_ui8.PanelSectionRow, { children: /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)(import_ui8.ButtonItem, { layout: "below", onClick: showRemote, children: [
        /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(FaGamepad, { style: { marginRight: 8 } }),
        "Control page with controller"
      ] }) }),
      /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(MediaRow, {}),
      /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(import_ui8.PanelSectionRow, { children: /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)(
        import_ui8.ButtonItem,
        {
          layout: "below",
          onClick: () => {
            detach();
            setState({ viewMode: 3 /* Closed */ });
          },
          children: [
            /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(FaTimes, { style: { marginRight: 8 } }),
            "Close picture"
          ]
        }
      ) }),
      /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(import_ui8.PanelSectionRow, { children: /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(import_ui8.ButtonItem, { layout: "below", label: "Watching", description: hostOf(s.url), onClick: showSourcesModal, children: "Change\u2026" }) }),
      /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(import_ui8.PanelSectionRow, { children: /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(import_ui8.ButtonItem, { layout: "below", onClick: showAddressModal, children: "Go to address\u2026" }) }),
      /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(import_ui8.PanelSectionRow, { children: /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(
        import_ui8.ToggleField,
        {
          label: "Large",
          description: "Fill most of the screen",
          checked: s.viewMode === 1 /* Expand */,
          onChange: (v) => setState({ viewMode: v ? 1 /* Expand */ : 2 /* Picture */ })
        }
      ) }),
      /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(import_ui8.PanelSectionRow, { children: /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(
        import_ui8.ToggleField,
        {
          label: "Fill window when a video plays",
          description: "Hides the rest of the website. Press Menu in the remote to switch back.",
          checked: s.autofill,
          onChange: (v) => setState({ autofill: v })
        }
      ) })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(JellyfinSection, {}),
    /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)(import_ui8.PanelSection, { title: "Look", children: [
      /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(import_ui8.PanelSectionRow, { children: /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(
        import_ui8.ToggleField,
        {
          label: "Dark mode",
          description: "Sites with a dark theme use it, like YouTube",
          checked: s.dark !== "off",
          onChange: (v) => setState({ dark: v ? "prefer" : "off" })
        }
      ) }),
      s.dark !== "off" && /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(import_ui8.PanelSectionRow, { children: /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(
        import_ui8.ToggleField,
        {
          label: "Force dark on every site",
          description: "Also darkens sites without a dark theme. Some may look odd.",
          checked: s.dark === "force",
          onChange: (v) => setState({ dark: v ? "force" : "prefer" })
        }
      ) }),
      /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(import_ui8.PanelSectionRow, { children: /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(
        import_ui8.SliderField,
        {
          label: "Transparency",
          description: "See your game through the picture. 0% = solid",
          value: Math.round((1 - s.opacity) * 100),
          min: 0,
          max: 70,
          step: 5,
          showValue: true,
          valueSuffix: "%",
          resetValue: 0,
          onChange: (v) => setState({ opacity: 1 - v / 100 })
        }
      ) })
    ] }),
    s.viewMode === 2 /* Picture */ && /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)(import_ui8.PanelSection, { title: "Picture", children: [
      /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(import_ui8.PanelSectionRow, { children: /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(PositionGrid, {}) }),
      /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(import_ui8.PanelSectionRow, { children: /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(
        import_ui8.SliderField,
        {
          label: "Size",
          description: "Width of the picture as a share of the screen",
          value: Math.round(s.size * 100),
          min: 10,
          max: 80,
          step: 1,
          showValue: true,
          valueSuffix: "%",
          resetValue: 28,
          onChange: (v) => setState({ size: v / 100 })
        }
      ) }),
      /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(import_ui8.PanelSectionRow, { children: /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(
        import_ui8.SliderField,
        {
          label: "Edge spacing",
          value: marginIndex,
          min: 0,
          max: MARGINS.length - 1,
          step: 1,
          notchCount: MARGINS.length,
          notchTicksVisible: true,
          notchLabels: MARGINS.map((x, i) => ({ label: x.label, notchIndex: i, value: i })),
          onChange: (i) => setState({ margin: MARGINS[i].value })
        }
      ) }),
      /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(import_ui8.PanelSectionRow, { children: /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(
        import_ui8.SliderField,
        {
          label: "Left \u2194 right",
          description: "0% = left edge, 100% = right edge",
          value: Math.round(placeOf(s)[0] * 100),
          min: 0,
          max: 100,
          step: 1,
          showValue: true,
          valueSuffix: "%",
          onChange: (v) => setState({ posX: v / 100, posY: placeOf(getState())[1] })
        }
      ) }),
      /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(import_ui8.PanelSectionRow, { children: /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(
        import_ui8.SliderField,
        {
          label: "Up \u2195 down",
          description: "0% = top edge, 100% = bottom edge",
          value: Math.round(placeOf(s)[1] * 100),
          min: 0,
          max: 100,
          step: 1,
          showValue: true,
          valueSuffix: "%",
          onChange: (v) => setState({ posY: v / 100, posX: placeOf(getState())[0] })
        }
      ) })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(import_ui8.PanelSection, { children: /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(import_ui8.PanelSectionRow, { children: /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(
      import_ui8.ToggleField,
      {
        label: "Show diagnostics",
        checked: s.showDiagnostics,
        onChange: (v) => setState({ showDiagnostics: v })
      }
    ) }) }),
    s.showDiagnostics && /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(Diagnostics, {}),
    /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(ForgejoUpdatesSection, {})
  ] });
};

// src/index.tsx
var import_jsx_runtime8 = __toESM(require_jsx_runtime(), 1);
var index_default = definePlugin(() => {
  setState({ viewMode: 3 /* Closed */, visible: true });
  routerHook.addGlobalComponent("CouchPiP", PipOuter);
  const stopUpdates = startForgejoChecks();
  return {
    name: PLUGIN_NAME,
    titleView: /* @__PURE__ */ (0, import_jsx_runtime8.jsx)("div", { className: import_ui9.staticClasses.Title, children: PLUGIN_NAME }),
    icon: /* @__PURE__ */ (0, import_jsx_runtime8.jsx)(FaTv, {}),
    content: /* @__PURE__ */ (0, import_jsx_runtime8.jsx)(Settings, {}),
    onDismount() {
      routerHook.removeGlobalComponent("CouchPiP");
      stopUpdates();
    }
  };
});
export {
  index_default as default
};
