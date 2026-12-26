var CRungstorexCP1252 =
    "\u20AC\u0081\u201A\u0192\u201E\u2026\u2020\u2021\u02C6\u2030\u0160\u2039\u0152\u008D\u017D\u008F" +
    "\u0090\u2018\u2019\u201C\u201D\u2022\u2013\u2014\u02DC\u2122\u0161\u203A\u0153\u009D\u017E\u0178";

/* Text to single bytes (Windows-1252), stored as one character per byte. */
function CRungstorexEncode(s)
{
    return s.replace(/[\u0080-\uFFFF]/g, function (c)
    {
        var code = c.charCodeAt(0);
        if (code >= 160 && code < 256) return c;
        var i = CRungstorexCP1252.indexOf(c);
        return i >= 0 ? String.fromCharCode(128 + i) : "?";
    });
}

function CRungstorexDecode(s)
{
    return s.replace(/[\u0080-\u009F]/g, function (c)
    {
        return CRungstorexCP1252.charAt(c.charCodeAt(0) - 128);
    });
}

function CRungstorexPack(value, bytes)
{
    var out = "";
    for (var k = 0; k < bytes; k++) out += String.fromCharCode((value >>> (8 * k)) & 255);
    return out;
}

function CRungstorexUnpack(data, pos, bytes)
{
    var value = 0;
    for (var k = 0; k < bytes; k++) value |= (data.charCodeAt(pos + k) & 255) << (8 * k);
    return value;
}

/* One of the four stores: integers, bools, shorts or strings. */
/** @constructor */
function CRungstorexBank(blank, cast, width, version, countKey, suffix)
{
    this.v = [];
    this.base = 0;            /* 0-based or 1-based, from the object's properties */
    this.blank = blank;
    this.cast = cast;
    this.width = width;       /* bytes per value in binary files, 0 = zero-terminated string */
    this.version = version;   /* binary file type number when saved on its own */
    this.countKey = countKey; /* INI key holding the size */
    this.suffix = suffix;     /* INI section suffix used by "save/load all" */
}

CRungstorexBank.prototype =
{
    slot: function (index)
    {
        var i = (index | 0) - this.base;
        return (i >= 0 && i < this.v.length) ? i : -1;
    },
    get: function (index)
    {
        var i = this.slot(index);
        return i < 0 ? this.blank : this.v[i];
    },
    /* Writes outside the array are ignored, as on Windows. */
    set: function (index, value)
    {
        var i = this.slot(index);
        if (i >= 0) this.v[i] = this.cast(value);
    },
    add: function (index, value)
    {
        var i = this.slot(index);
        if (i >= 0) this.v[i] = this.cast(this.v[i] + this.cast(value));
    },
    sub: function (index, value)
    {
        var i = this.slot(index);
        if (i >= 0) this.v[i] = this.cast(this.v[i] - this.cast(value));
    },
    range: function (from, to, value)
    {
        var a = (from | 0) - this.base;
        var b = (to | 0) - this.base;
        if (a < 0 || b < 0 || a > b) return;
        var x = this.cast(value);
        for (; a <= b && a < this.v.length; a++) this.v[a] = x;
    },
    clear: function ()
    {
        for (var i = 0; i < this.v.length; i++) this.v[i] = this.blank;
    },
    /* "Expand" keeps the contents (and can also shrink). */
    expand: function (size)
    {
        size = size | 0;
        if (size < 0) return;
        var old = this.v.length;
        this.v.length = size;
        for (var i = old; i < size; i++) this.v[i] = this.blank;
    },
    /* "Resize" also wipes the contents. */
    resize: function (size)
    {
        if ((size | 0) < 0) return;
        this.expand(size);
        this.clear();
    },

    toBinary: function ()
    {
        var out = CRungstorexPack(this.v.length, 4) + CRungstorexPack(this.base, 1);
        for (var i = 0; i < this.v.length; i++)
        {
            if (this.width) out += CRungstorexPack(this.v[i], this.width);
            else out += CRungstorexEncode(this.v[i].split("\u0000")[0]) + "\u0000";
        }
        return out;
    },
    toIni: function (section)
    {
        var out = "[" + CRungstorexEncode(section) + "]\r\n" +
            this.countKey + "=" + this.v.length + "\r\n" +
            "Base=" + this.base + "\r\n";
        for (var i = 0; i < this.v.length; i++)
        {
            out += i + "=" + CRungstorexEncode(String(this.v[i])) + "\r\n";
        }
        return out;
    },
    fromIni: function (ini, section)
    {
        var keys = ini[CRungstorexEncode(section).toLowerCase()];
        if (!keys) return;
        var size = parseInt(keys[this.countKey.toLowerCase()], 10) || 0;
        if (size <= 0) return;
        this.base = parseInt(keys["base"], 10) === 1 ? 1 : 0;
        var values = [];
        for (var i = 0; i < size; i++)
        {
            var raw = keys["" + i] || "";
            if (this.width) values.push(this.cast(parseInt(raw, 10) || 0));
            else values.push(CRungstorexDecode(raw.substring(0, 9999)));
        }
        this.v = values;
    }
};

/* The store is global: every Global Store X object shares it until the page closes. */
var CRungstorexStore =
{
    ready: false,
    ints: new CRungstorexBank(0, function (x) { return x | 0; }, 4, 0, "NoOfValues", "Ints"),
    bools: new CRungstorexBank(0, function (x) { return (x | 0) !== 0 ? 1 : 0; }, 1, 2, "NoOfBools", "Bools"),
    shorts: new CRungstorexBank(0, function (x) { return (x << 16) >> 16; }, 2, 4, "NoOfShorts", "Shorts"),
    strs: new CRungstorexBank("", function (x) { return String(x); }, 0, 1, "NoOfStrings", "Strings")
};

/*
 * "Files" live in the browser's localStorage. If there is no saved copy, a file of the
 * same name next to index.html is used, so data shipped with a game still loads.
 * These are plain functions on purpose: the Final Project compressor breaks "this"
 * inside grouped helper objects.
 */
var CRungstorexCache = {};

function CRungstorexName(path)
{
    return String(path).split(/[\\\/]/).pop();
}

function CRungstorexKey(rh, path)
{
    var app = (rh.rhApp && rh.rhApp.appName) || "";
    return "gstorex:" + app + ":" + CRungstorexName(path).toLowerCase();
}

function CRungstorexRead(rh, path)
{
    var key = CRungstorexKey(rh, path);
    if (Object.prototype.hasOwnProperty.call(CRungstorexCache, key)) return CRungstorexCache[key];
    try
    {
        var saved = window.localStorage.getItem(key);
        if (saved !== null) return saved;
    }
    catch (e) { }
    var name = CRungstorexName(path);
    if (name === "") return null;
    /* Remember the answer, so the server is asked only once per file. */
    var data = null;
    try
    {
        var request = new XMLHttpRequest();
        request.open("GET", encodeURIComponent(name), false);
        request.overrideMimeType("text/plain; charset=x-user-defined");
        request.send(null);
        if (request.status === 200)
        {
            data = request.responseText.replace(/[\s\S]/g, function (c)
            {
                return String.fromCharCode(c.charCodeAt(0) & 255);
            });
        }
    }
    catch (e) { }
    CRungstorexCache[key] = data;
    return data;
}

function CRungstorexWrite(rh, path, data)
{
    var key = CRungstorexKey(rh, path);
    CRungstorexCache[key] = data;
    try { window.localStorage.setItem(key, data); }
    catch (e) { console.log("gstorex: could not store " + path + " (" + e + ")"); }
}

function CRungstorexParseIni(text)
{
    var ini = Object.create(null);
    var keys = null;
    var lines = text.split(/\r\n|\r|\n/);
    for (var i = 0; i < lines.length; i++)
    {
        var line = lines[i].trim();
        if (line.charAt(0) === "[" && line.indexOf("]") > 0)
        {
            var name = line.substring(1, line.lastIndexOf("]")).toLowerCase();
            /* Windows only reads the first section of a given name. */
            if (name in ini) keys = null;
            else keys = ini[name] = Object.create(null);
            continue;
        }
        var eq = line.indexOf("=");
        if (!keys || eq < 0 || line.charAt(0) === ";") continue;
        var key = line.substring(0, eq).trim().toLowerCase();
        var value = line.substring(eq + 1).trim();
        var quote = value.charAt(0);
        if (value.length > 1 && (quote === "\"" || quote === "'") && value.charAt(value.length - 1) === quote)
        {
            value = value.substring(1, value.length - 1);
        }
        if (!(key in keys)) keys[key] = value;
    }
    return ini;
}

/* bank = one store, or null for "save all". */
function CRungstorexSaveBinary(rh, path, bank)
{
    var s = CRungstorexStore;
    var data = bank
        ? CRungstorexPack(bank.version, 2) + bank.toBinary()
        : CRungstorexPack(3, 2) + s.ints.toBinary() + s.bools.toBinary() + s.shorts.toBinary() + s.strs.toBinary();
    CRungstorexWrite(rh, path, data);
}

/* A single store can be loaded from its own file type or out of a "save all" file. */
function CRungstorexLoadBinary(rh, path, bank)
{
    var s = CRungstorexStore;
    var data = CRungstorexRead(rh, path);
    if (data === null || data.length < 2) return;
    var version = CRungstorexUnpack(data, 0, 2);
    if (version !== 3 && (!bank || version !== bank.version)) return;
    var sections = version === 3 ? [s.ints, s.bools, s.shorts, s.strs] : [bank];
    var pos = 2;
    for (var n = 0; n < sections.length; n++)
    {
        var target = sections[n];
        if (pos + 5 > data.length) return;
        var size = CRungstorexUnpack(data, pos, 4);
        var base = CRungstorexUnpack(data, pos + 4, 1) === 1 ? 1 : 0;
        pos += 5;
        if (size < 0) return;
        var values = [];
        for (var i = 0; i < size; i++)
        {
            if (target.width)
            {
                if (pos + target.width > data.length) return;
                values.push(target.cast(CRungstorexUnpack(data, pos, target.width)));
                pos += target.width;
            }
            else
            {
                var end = data.indexOf("\u0000", pos);
                if (end < 0) return;
                values.push(CRungstorexDecode(data.substring(pos, end)));
                pos = end + 1;
            }
        }
        if (!bank || bank === target)
        {
            target.v = values;
            target.base = base;
        }
        if (bank === target) return;
    }
}

/* Saving replaces the whole file, as on Windows. */
function CRungstorexSaveIni(rh, path, group, bank)
{
    var s = CRungstorexStore;
    var text = "";
    if (bank) text = bank.toIni(group);
    else
    {
        var all = [s.ints, s.strs, s.bools, s.shorts];
        for (var i = 0; i < all.length; i++) text += all[i].toIni(group + all[i].suffix);
    }
    CRungstorexWrite(rh, path, text);
}

function CRungstorexLoadIni(rh, path, group, bank)
{
    var s = CRungstorexStore;
    var data = CRungstorexRead(rh, path);
    if (data === null) return;
    var ini = CRungstorexParseIni(data);
    if (bank) bank.fromIni(ini, group);
    else
    {
        var all = [s.ints, s.strs, s.bools, s.shorts];
        for (var i = 0; i < all.length; i++) all[i].fromIni(ini, group + all[i].suffix);
    }
}

function CRungstorex()
{
}

/*
 * Methods are assigned one by one instead of through CServices.extend, because that
 * helper takes different arguments in different Clickteam runtimes.
 */
CRungstorex.prototype = new CRunExtension();

CRungstorex.prototype.getNumberOfConditions = function ()
{
    return 3;
};

CRungstorex.prototype.createRunObject = function (file, cob, version)
{
    var s = CRungstorexStore;
    /* Only the first object created sets up the sizes, as on Windows. */
    if (s.ready) return false;
    s.ready = true;
    file.skipBytes(8);
    var intSize = file.readAInt();
    var strSize = file.readAInt();
    var boolSize = file.readAInt();
    var shortSize = file.readAInt();
    console.log("gstorex: started, array sizes " + [intSize, strSize, boolSize, shortSize].join(", "));
    s.ints.base = file.readAByte() ? 1 : 0;
    s.strs.base = file.readAByte() ? 1 : 0;
    s.bools.base = file.readAByte() ? 1 : 0;
    s.shorts.base = file.readAByte() ? 1 : 0;
    s.ints.resize(Math.max(intSize, 0));
    s.strs.resize(Math.max(strSize, 0));
    s.bools.resize(Math.max(boolSize, 0));
    s.shorts.resize(Math.max(shortSize, 0));
    return false;
};

CRungstorex.prototype.handleRunObject = function ()
{
    return CRunExtension.REFLAG_ONESHOT;
};

CRungstorex.prototype.condition = function (num, cnd)
{
    var s = CRungstorexStore;
    var bank = num === 0 ? s.ints : (num === 1 ? s.bools : s.shorts);
    var value = bank.get(cnd.getParamExpression(this.rh, 0));
    return cnd.compareValues(this.rh, 1, value);
};

CRungstorex.prototype.action = function (num, act)
{
    var s = CRungstorexStore;
    var rh = this.rh;
    function n(i) { return act.getParamExpression(rh, i); }
    function t(i) { return act.getParamExpString(rh, i); }
    function f() { return act.getParamFilename(rh, 0); }

    switch (num)
    {
        case 0: s.ints.set(n(0), n(1)); break;
        case 1: s.bools.set(n(0), n(1)); break;
        case 2: s.strs.set(n(0), t(1)); break;
        case 3: s.ints.add(n(0), n(1)); break;
        case 4: s.bools.range(n(0), n(1), n(2)); break;
        case 5: s.strs.add(n(0), t(1)); break;
        case 6: s.ints.sub(n(0), n(1)); break;
        case 7: s.bools.clear(); break;
        case 8: s.ints.range(n(0), n(1), n(2)); break;
        case 9: s.strs.range(n(0), n(1), t(2)); break;
        case 10: s.ints.clear(); break;
        case 11: s.ints.resize(n(0)); break;
        case 12: s.ints.expand(n(0)); break;
        case 13: s.strs.clear(); break;
        case 14: s.strs.resize(n(0)); break;
        case 15: s.strs.expand(n(0)); break;
        case 16: s.bools.resize(n(0)); break;
        case 17: s.bools.expand(n(0)); break;

        case 18: CRungstorexSaveIni(rh, f(), t(1), s.ints); break;
        case 19: CRungstorexSaveIni(rh, f(), t(1), s.strs); break;
        case 20: CRungstorexSaveIni(rh, f(), t(1), s.bools); break;
        case 21: CRungstorexSaveIni(rh, f(), t(1), null); break;
        case 22: CRungstorexLoadIni(rh, f(), t(1), s.ints); break;
        case 23: CRungstorexLoadIni(rh, f(), t(1), s.strs); break;
        case 24: CRungstorexLoadIni(rh, f(), t(1), s.bools); break;
        case 25: CRungstorexLoadIni(rh, f(), t(1), null); break;

        case 26: CRungstorexSaveBinary(rh, f(), s.ints); break;
        case 27: CRungstorexSaveBinary(rh, f(), s.strs); break;
        case 28: CRungstorexSaveBinary(rh, f(), s.bools); break;
        case 29: CRungstorexSaveBinary(rh, f(), null); break;
        case 30: CRungstorexLoadBinary(rh, f(), s.ints); break;
        case 31: CRungstorexLoadBinary(rh, f(), s.strs); break;
        case 32: CRungstorexLoadBinary(rh, f(), s.bools); break;
        case 33: CRungstorexLoadBinary(rh, f(), null); break;

        case 34: s.shorts.set(n(0), n(1)); break;
        case 35: s.shorts.add(n(0), n(1)); break;
        case 36: s.shorts.sub(n(0), n(1)); break;
        case 37: s.shorts.range(n(0), n(1), n(2)); break;
        case 38: s.shorts.clear(); break;
        case 39: s.shorts.resize(n(0)); break;
        case 40: s.shorts.expand(n(0)); break;

        /* The Windows "shorts (ini)" actions have no group parameter and do not work there. */
        case 41:
        case 42: console.log("gstorex: shorts INI actions are not supported"); break;

        case 43: CRungstorexSaveBinary(rh, f(), s.shorts); break;
        case 44: CRungstorexLoadBinary(rh, f(), s.shorts); break;
    }
};

CRungstorex.prototype.expression = function (num)
{
    var s = CRungstorexStore;
    switch (num)
    {
        case 0: return s.ints.get(this.ho.getExpParam());
        case 1: return s.bools.get(this.ho.getExpParam());
        case 2: return s.strs.get(this.ho.getExpParam());
        case 3: return s.ints.v.length;
        case 4: return s.strs.v.length;
        case 5: return s.ints.base;
        case 6: return s.strs.base;
        case 7: return s.bools.v.length;
        case 8: return s.bools.base;
        case 9: return s.shorts.get(this.ho.getExpParam());
        case 10: return s.shorts.v.length;
        case 11: return s.shorts.base;
    }
    return 0;
};
