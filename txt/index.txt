(function () {
    "use strict";

    /*
     * Slang Translate (sem chave) — Endcord Mobile (Revenge / Bunny)
     *
     * Dicionário PT-BR <-> EN editável + tradução automática (dois endpoints, sem API key).
     * Envio: PT -> EN. Recebimento: EN -> PT. Detecta o idioma sozinho. Sem preview.
     */

    var vd = vendetta;
    var React = vd.metro.common.React;
    var RN = vd.metro.common.ReactNative;
    var h = React.createElement;
    var View = RN.View, Text = RN.Text, Pressable = RN.Pressable,
        ScrollView = RN.ScrollView, TextInput = RN.TextInput, Switch = RN.Switch;
    var FluxDispatcher = vd.metro.common.FluxDispatcher;
    var store = vd.plugin.storage;
    var log = vd.logger;
    var patcher = vd.patcher;

    var DEFAULTS = {
        enabled: true,
        translateSent: true,
        translateReceived: true,
        skipOwn: true,
        showButton: true,
        onlineEnabled: true,
        autoDetect: true,
        dictPTEN: "",
        dictENPT: ""
    };

    var unpatches = [];
    var pendingRedraw = new Set();
    var translations = new Map();
    var inflight = new Map();
    var warnedNetwork = false;
    var ChatButton = null;
    var LanguageIcon = null;

    // ---------------------------------------------------------------- helpers

    function getBunny() {
        try { return typeof window !== "undefined" ? window.bunny : undefined; } catch (e) { return undefined; }
    }

    function moduleAt(path) {
        try {
            var b = getBunny();
            return b && b.metro && typeof b.metro.findByFilePath === "function"
                ? b.metro.findByFilePath(path) : undefined;
        } catch (e) { return undefined; }
    }

    function findStore(name) {
        try { return vd.metro.findByStoreName(name); } catch (e) { return undefined; }
    }

    function myId() {
        try {
            var u = findStore("UserStore").getCurrentUser();
            return u ? String(u.id) : "";
        } catch (e) { return ""; }
    }

    function toast(message, icon) {
        try {
            var id = icon ? vd.ui.assets.getAssetIDByName(icon) : undefined;
            vd.ui.toasts.showToast(String(message), id);
        } catch (e) { /* toast é só cosmetic */ }
    }

    function setting(key) {
        var value = store[key];
        return value === undefined ? DEFAULTS[key] : value;
    }

    function initSettings() {
        Object.keys(DEFAULTS).forEach(function (key) {
            if (store[key] === undefined || typeof store[key] !== typeof DEFAULTS[key]) {
                store[key] = DEFAULTS[key];
            }
        });
    }

    function isOn() { return !!setting("enabled"); }

    function toggleEnabled() {
        store.enabled = !isOn();
        toast(isOn() ? "🌐 Tradução ATIVADA" : "🌐 Tradução DESATIVADA", "LanguageIcon");
    }

    // ------------------------------------------------------------- dictionaries

    var BUILTIN_PT_EN = [
        ["kkkkk", "lol"], ["kkkk", "lol"], ["kkk", "lol"], ["kk", "lol"],
        ["vlw d+", "thx a lot"], ["vlw", "thx"], ["valeu", "thx"], ["obrigado", "thx"], ["obrigada", "thx"],
        ["blz entao", "ok then"], ["blz então", "ok then"], ["blz", "ok"], ["beleza", "ok"], ["bele", "ok"], ["fechou", "deal"], ["fecho", "deal"],
        ["mn", "bro"], ["mano", "bro"], ["mermão", "bro"], ["irmão", "bro"], ["irmao", "bro"], ["galera", "guys"], ["gente", "guys"], ["cara", "dude"],
        ["qro", "wanna"], ["quero", "want"], ["qro n", "don't wanna"], ["vamo", "let's go"], ["vamos", "let's go"], ["bora", "let's go"],
        ["tm", "love u"], ["te amo", "love u"], ["amo vc", "love u"], ["tmj", "love u 2"],
        ["flw", "see ya"], ["falou", "see ya"], ["té", "see ya"], ["ate", "see ya"], ["até", "see ya"],
        ["nsei", "idk"], ["sei lá", "idk"], ["sei la", "idk"], ["não sei", "idk"], ["nao sei", "idk"],
        ["dboa", "chill"], ["dbo", "chill"], ["brabo", "sick"], ["brabu", "sick"], ["brabão", "badass"], ["fodão", "badass"], ["foda", "dope"], ["d+", "as hell"], ["demais", "as hell"],
        ["bizarro", "weird"], ["maluco", "crazy"], ["loko", "crazy"], ["louco", "crazy"], ["pidão", "needy"],
        ["rolê", "hangout"], ["resenha", "hangout"], ["zoeira", "joking"], ["zoando", "joking"], ["zoar", "joke"], ["piada", "joke"], ["brincadeira", "joke"],
        ["td bem", "all good"], ["tudo bem", "all good"], ["td optimize", "all good"],
        ["q merda", "wtf"], ["que merda", "wtf"], ["q porra", "wtf"], ["nossa", "omg"], ["caralho", "damn"], ["porra", "damn"], ["merda", "shit"], ["bosta", "shit"], ["merdinha", "bullshit"],
        ["vc", "u"], ["você", "u"], ["voce", "u"], ["seu", "ur"], ["sua", "ur"], ["pfv", "pls"], ["por favor", "pls"],
        ["bom dia", "gm"], ["boa noite", "gn"], ["boa tarde", "good afternoon"], ["oi", "hi"], ["olá", "hi"], ["ola", "hi"], ["opa", "yo"], ["salve", "yo"], ["salve salve", "yo"],
        ["e aí", "what's up"], ["e ai", "what's up"], ["eae", "what's up"], ["oq", "what"], ["o que", "what"], ["o que ta rolando", "what's going on"], ["o que tá rolando", "what's going on"], ["q ta rolando", "what's going on"], ["o que é isso", "what's this"], ["pq", "why"], ["por que", "why"], ["porque", "because"], ["qnd", "when"], ["quando", "when"], ["cm", "how"], ["como", "how"], ["tá bom", "ok"], ["ta bom", "ok"], ["boa sorte", "good luck"], ["até mais", "see ya"], ["até logo", "see ya"], ["não faz isso", "don't do that"], ["eu sei", "i know"], ["não sei não", "idk man"],
        ["tb", "too"], ["também", "too"], ["tambem", "too"], ["ngm", "nobody"], ["ninguém", "nobody"], ["ninguem", "nobody"], ["cmo", "c'mon"],
        ["bjs", "kisses"], ["beijos", "kisses"], ["bj", "kiss"], ["abraço", "hug"], ["abraco", "hug"],
        ["bagulho", "stuff"], ["fds", "weekend"], ["final de semana", "weekend"], ["boa", "nice"], ["boaa", "nice"], ["show", "nice"], ["top", "nice"], ["linda", "beautiful"], ["bonito", "pretty"], ["gostoso", "hot"], ["lixo", "trash"],
        ["tá", "it is"], ["ta", "it is"], ["tô", "I'm"], ["tou", "I'm"], ["sim", "yes"], ["não", "no"], ["nao", "no"], ["talvez", "maybe"],
        ["desculpa", "sorry"], ["desculpe", "sorry"], ["foda-se", "f u"], ["foda se", "f u"], ["caguei", "don't care"], ["não importa", "doesn't matter"], ["nao importa", "doesn't matter"], ["tanto faz", "whatever"],
        ["espera", "wait"], ["pera", "wait"], ["olha", "look"], ["escuta", "listen"], ["vem", "come"], ["vai", "go"], ["para", "stop"], ["calma", "chill out"], ["relaxa", "relax"],
        ["chamada", "call"], ["hoje", "today"], ["amanhã", "tomorrow"], ["agora", "now"], ["depois", "later"], ["trabalho", "work"], ["escola", "school"], ["aula", "class"], ["cansado", "tired"], ["com fome", "hungry"], ["com sono", "sleepy"]
    ];

    var BUILTIN_EN_PT = [
        ["lmao", "kkkk"], ["lol", "kk"], ["hahaha", "kkkk"], ["haha", "kk"], ["hehe", "kk"], ["rofl", "kkkk"],
        ["brb", "já volto"], ["wtf", "q merda"], ["omg", "nossa"], ["oof", "nossa"], ["smh", "nossa"], ["yikes", "nossa"],
        ["idk", "nsei"], ["dunno", "nsei"], ["no clue", "nsei"], ["idc", "não me importo"], ["don't care", "não me importo"], ["dont care", "não me importo"],
        ["tbh", "falando a verdade"], ["ngl", "pelo amor"], ["irl", "na vida real"], ["iirc", "se eu lembrar"], ["fr fr", "sem brincadeira"],
        ["gg wp", "boa jogada"], ["gg", "boa"], ["no problem", "sem prob"], ["np", "sem prob"],
        ["you're", "vc é"], ["you are", "você é"], ["u", "vc"], ["ur", "seu"], ["please", "pfv"], ["pls", "pfv"],
        ["gonna", "vou"], ["wanna", "quer"], ["gotta", "tenho que"], ["kinda", "meio"], ["sorta", "meio"],
        ["sus", "suspeito"], ["no cap", "sem brincadeira"], ["cap", "fake"], ["for real", "sério"], ["serious", "sério"], ["jk", "zoando"],
        ["bro", "mano"], ["bruh", "cara"], ["dude", "cara"], ["mate", "cara"], ["man", "mn"], ["guys", "galera"], ["everyone", "galera"],
        ["nice", "boa"], ["cool", "boa"], ["sick", "brabo"], ["dope", "foda"], ["chill", "dboa"], ["lit", "brabo"], ["fire", "brabo"], ["goated", "brabo"],
        ["tysm", "vlw demais"], ["thanks", "vlw"], ["thank you", "vlw"], ["thx", "vlw"], ["ty", "vlw"],
        ["see ya", "flw"], ["cya", "flw"], ["gn", "boa noite"], ["gm", "bom dia"], ["good night", "boa noite"], ["good morning", "bom dia"],
        ["my bad", "minha culpa"], ["sorry", "desculpa"], ["damn", "caralho"], ["shit", "merda"], ["bullshit", "merdinha"], ["fuck", "foda-se"], ["fck", "foda-se"],
        ["weekend", "fds"], ["hangout", "rolê"], ["joke", "zoeira"], ["kidding", "zoando"], ["kidding me", "zoando"],
        ["asap", "logo"], ["afk", "ausente"], ["ikr", "né"], ["ily", "te amo"], ["love u", "te amo"], ["love you", "te amo"],
        ["wyd", "o que ta fazendo"], ["wya", "onde vc tá"], ["what's going on", "o que ta rolando"], ["what are you doing", "o que ta fazendo"], ["what's up", "e aí"], ["wassup", "e aí"], ["sup", "e aí"], ["omw", "to indo"], ["on my way", "to indo"], ["good luck", "boa sorte"], ["see you later", "até mais"], ["i don't know", "nsei"], ["i love you", "te amo"], ["i know", "eu sei"], ["are you serious", "vc tá sério"], ["you serious", "vc sério"], ["don't do that", "não faz isso"],
        ["yeah", "sim"], ["yep", "sim"], ["ya", "sim"], ["nope", "não"], ["nah", "não"], ["maybe", "talvez"], ["yes", "sim"], ["no", "não"],
        ["hi", "oi"], ["hello", "oi"], ["hey", "ei"], ["yo", "salve"],
        ["wait", "espera"], ["hold on", "pera"], ["look", "olha"], ["listen", "escuta"], ["come on", "vamo"], ["let's go", "vamo"], ["shut up", "cala boca"], ["go away", "vai embora"], ["come here", "vem cá"], ["relax", "relaxa"], ["calm down", "calma"],
        ["whatever", "tanto faz"], ["doesn't matter", "não importa"], ["beautiful", "linda"], ["pretty", "bonita"], ["hot", "gostoso"], ["trash", "lixo"], ["crazy", "maluco"], ["weird", "bizarro"],
        ["stuff", "bagulho"], ["thing", "bagulho"], ["deal", "fechou"], ["no way", "não é possível"], ["best", "melhor"], ["worst", "pior"],
        ["hug", "abraço"], ["kiss", "beijo"], ["kisses", "bjs"], ["call", "chamada"], ["add me", "me add"], ["dm me", "me chama no pv"],
        ["i'm", "tô"], ["i am", "tô"], ["i love it", "amo isso"], ["friend", "amigo"], ["brother", "irmão"], ["sister", "irmã"], ["family", "família"],
        ["work", "trabalho"], ["school", "escola"], ["class", "aula"], ["hungry", "com fome"], ["tired", "cansado"], ["sleepy", "com sono"],
        ["today", "hoje"], ["tomorrow", "amanhã"], ["later", "depois"], ["now", "agora"], ["smth", "algo"], ["sth", "algo"]
    ];

    function escapeRe(text) {
        return String(text).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    }

    function sortedUnique(pairs) {
        var seen = {};
        return pairs.filter(function (pair) {
            var key = String(pair[0]).toLowerCase();
            if (seen[key]) return false;
            seen[key] = true;
            return true;
        }).sort(function (a, b) { return b[0].length - a[0].length; });
    }

    /** Linhas "origem=destino" escritas pelo usuário; user entries ganham das nativas */
    function parseUserDict(text) {
        return String(text || "").split(/\r?\n/).map(function (line) {
            var i = line.indexOf("=");
            if (i < 1) return null;
            var from = line.slice(0, i).trim();
            var to = line.slice(i + 1).trim();
            if (!from || !to || from.length > 60 || to.length > 60 || /QZSL/.test(from + to)) return null;
            return [from, to];
        }).filter(Boolean);
    }

    var dictCache = { key: null, ptEn: [], enPt: [] };

    function dictionaries() {
        var key = String(setting("dictPTEN")) + "\u0000" + String(setting("dictENPT"));
        if (dictCache.key === key) return dictCache;
        dictCache = {
            key: key,
            ptEn: sortedUnique(parseUserDict(setting("dictPTEN")).concat(BUILTIN_PT_EN)),
            enPt: sortedUnique(parseUserDict(setting("dictENPT")).concat(BUILTIN_EN_PT))
        };
        return dictCache;
    }

    /** Troca gírias por marcadores; o tradutor online não mexe nos marcadores */
    function maskSlang(text, dict) {
        var map = {};
        var n = 0;
        var out = String(text);
        for (var i = 0; i < dict.length; i++) {
            var src = dict[i][0], dst = dict[i][1];
            var re = new RegExp("(^|[^\\w])(" + escapeRe(src) + ")(?!\\w)", "gi");
            out = out.replace(re, function (full, prefix, word) {
                var token = "QZSL" + (n++) + "ZQ";
                var upper = word[0] === word[0].toUpperCase() && word[0] !== word[0].toLowerCase();
                map[token] = upper ? dst.charAt(0).toUpperCase() + dst.slice(1) : dst;
                return prefix + token;
            });
        }
        return { text: out, map: map };
    }

    function unmask(text, map) {
        return String(text).replace(/QZSL(\d+)ZQ/gi, function (full) {
            return map[full.toUpperCase()] || map[full] || full;
        });
    }

    /** Heurística simples pra não traduzir PT->PT ou EN->EN */
    function detectLang(text) {
        var t = " " + String(text).toLowerCase() + " ";
        var score = 0;
        if (/[áéíóúãõçêôâ]/i.test(text)) score += 3;
        var pt = ["não", "nao", "você", "voce", "vc", "que", "pra", "pro", "tá", "kk", "vlw", "blz", "mn", "brabo", "dboa", "é", "e aí", "eai", "obrigado", "também", "tambem", "ngm", "foda", "merda", "caralho", "fds", "rolê", "mano", "qro", "nsei", "flw", "salve", "opa", "sei la"];
        var en = ["the", "you", "what", "why", "how", "is ", "are ", "lol", "brb", "wtf", "omg", "idk", "please", "pls", " ur", "gonna", "wanna", "nice", "cool", "bro", "dude", " man", "lmao", "see ya", "thanks"];
        pt.forEach(function (w) { if (t.indexOf(w) !== -1) score += 2; });
        en.forEach(function (w) { if (t.indexOf(w) !== -1) score -= 2; });
        return score > 0 ? "pt" : "en";
    }

    // --------------------------------------------------------- online translation

    function withTimeout(promise, ms) {
        return new Promise(function (resolve, reject) {
            var done = false;
            var timer = setTimeout(function () {
                if (!done) { done = true; reject(new Error("timeout")); }
            }, ms);
            promise.then(function (value) {
                if (!done) { done = true; clearTimeout(timer); resolve(value); }
            }, function (error) {
                if (!done) { done = true; clearTimeout(timer); reject(error); }
            });
        });
    }

    function parseClassic(data) {
        if (!Array.isArray(data) || !Array.isArray(data[0])) return "";
        return data[0].map(function (part) {
            return part && part[0] ? String(part[0]) : "";
        }).join("").trim();
    }

    /** Dois endpoints: o clássico translate.googleapis.com e o usado pelo próprio Endcord */
    function onlineTranslate(text, to) {
        var encoded = encodeURIComponent(text);
        var classic = "https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=" + to + "&dt=t&q=" + encoded;
        return withTimeout(
            fetch(classic).then(function (res) {
                if (!res.ok) throw new Error("HTTP " + res.status);
                return res.json();
            }).then(parseClassic),
            12000
        ).then(function (out) {
            if (out) return out;
            throw new Error("resposta vazia");
        }).catch(function () {
            var query = [
                ["params.client", "gtx"],
                ["dataTypes", "TRANSLATION"],
                ["key", "AIzaSyDLEeFI5OtFBwYBIoK_jj5m32rZK5CkCXA"],
                ["query.sourceLanguage", "auto"],
                ["query.targetLanguage", to],
                ["query.text", text]
            ].map(function (pair) {
                return encodeURIComponent(pair[0]) + "=" + encodeURIComponent(pair[1]);
            }).join("&");
            var pa = "https://translate-pa.googleapis.com/v1/translate?" + query;
            return withTimeout(
                fetch(pa).then(function (res) {
                    if (!res.ok) throw new Error("HTTP " + res.status);
                    return res.json();
                }).then(function (data) {
                    return typeof data.translation === "string" ? data.translation.trim() : "";
                }),
                12000
            ).then(function (out) {
                if (out) return out;
                throw new Error("resposta vazia");
            });
        });
    }

    /** mode: "send" (alvo en) ou "receive" (alvo pt) */
    function translateText(text, mode) {
        var lang = detectLang(text);
        if (setting("autoDetect")) {
            if (mode === "send" && lang === "en") return Promise.resolve(text);
            if (mode === "receive" && lang === "pt") return Promise.resolve(text);
        }
        var to = mode === "send" ? "en" : "pt";
        var masked = maskSlang(text, to === "en" ? dictionaries().ptEn : dictionaries().enPt);

        if (!setting("onlineEnabled")) return Promise.resolve(unmask(masked.text, masked.map));

        return onlineTranslate(masked.text, to).then(function (out) {
            return unmask(out || masked.text, masked.map);
        }).catch(function (e) {
            if (!warnedNetwork) {
                warnedNetwork = true;
                toast("🌐 Tradução online falhou; usando só o dicionário", "CircleXIcon-primary");
            }
            log.warn("tradução online falhou, usando dicionário", e);
            return unmask(masked.text, masked.map);
        });
    }

    /** Traduz só texto normal; menções, emoji, links e código ficam byte a byte */
    function translatePreserving(text, mode) {
        var protectedPattern = /(```[\s\S]*?```|`[^`\n]*`|https?:\/\/[^\s<>]+|<@!?\d+>|<@&\d+>|<#\d+>|<a?:[\w~]+:\d+>)/g;
        var parts = String(text).split(protectedPattern);
        return Promise.all(parts.map(function (part, index) {
            if (index % 2 === 1 || !part.trim()) return Promise.resolve(part);
            return translateText(part, mode).then(function (out) { return out || part; });
        })).then(function (translated) { return translated.join(""); });
    }

    // ------------------------------------------------------------------ send

    function patchSend() {
        var actions;
        try { actions = vd.metro.findByProps("sendMessage", "editMessage"); } catch (e) { actions = undefined; }
        if (!actions || typeof actions.sendMessage !== "function") throw new Error("Ações de mensagem não encontradas");

        function rewrite(data) {
            if (!isOn() || !setting("translateSent") || !data || typeof data.content !== "string") return Promise.resolve();
            var content = data.content.trim();
            if (!content || content.length > 2000 || content.charAt(0) === "/") return Promise.resolve();
            if (/^```/.test(content)) return Promise.resolve();
            return translatePreserving(content, "send").then(function (out) {
                if (out && out !== data.content) data.content = out;
            }).catch(function (e) {
                log.error("não foi possível traduzir a mensagem enviada", e);
            });
        }

        unpatches.push(patcher.instead("sendMessage", actions, function (args, original) {
            var self = this;
            return rewrite(args[1]).then(function () { return original.apply(self, args); });
        }));
        unpatches.push(patcher.instead("editMessage", actions, function (args, original) {
            var self = this;
            return rewrite(args[2]).then(function () { return original.apply(self, args); });
        }));
    }

    // --------------------------------------------------------------- incoming

    function redraw(record) {
        if (!record || !record.id) return;
        pendingRedraw.add(record.id);
        setTimeout(function () {
            try {
                FluxDispatcher.dispatch({
                    type: "MESSAGE_UPDATE",
                    message: { id: record.id, channel_id: record.channel_id }
                });
            } catch (e) { /* ignore */ }
        }, 0);
    }

    function patchRows() {
        var RowManager;
        try { RowManager = vd.metro.findByName("RowManager"); } catch (e) { RowManager = undefined; }
        if (!RowManager || typeof RowManager.prototype.generate !== "function") {
            throw new Error("Gerador de mensagens (RowManager) não encontrado");
        }

        unpatches.push(patcher.after("generate", RowManager.prototype, function (args, row) {
            var input = args && args[0];
            var record = input && input.message;
            var native = row && row.type === 1 ? row.message : undefined;
            if (!native || !record || typeof record.content !== "string") return;

            if (pendingRedraw.delete(record.id)) row.changeType = 2;

            if (!isOn() || !setting("translateReceived")) return;
            if (setting("skipOwn") && record.author && String(record.author.id) === myId()) return;

            var content = record.content.trim();
            if (!content || content.length > 2000 || content.charAt(0) === "/") return;

            var key = String(record.id) + "\u0000" + content;
            var cached = translations.get(key);

            if (cached === undefined) {
                translations.set(key, null);
                if (inflight.has(key)) return;
                var job = translatePreserving(content, "receive")
                    .then(function (out) {
                        if (out && out !== content) {
                            translations.set(key, out);
                            redraw(record);
                        } else {
                            translations.set(key, "");
                        }
                    })
                    .catch(function (e) {
                        translations.delete(key);
                        log.error("não foi possível traduzir a mensagem recebida", e);
                        setTimeout(function () { translations.delete(key); }, 30000);
                    })
                    .then(function () { inflight.delete(key); });
                inflight.set(key, job);
                return;
            }

            if (cached && Array.isArray(native.content)) {
                var line = "\n\n🌐 " + cached;
                var last = native.content[native.content.length - 1];
                if (last && last.type === "text" && last.content === line) return;
                native.content = native.content.concat([{ type: "text", content: line }]);
            }
        }));
    }

    // ------------------------------------------------------------ chat button

    function resolveComponents() {
        try {
            var m = moduleAt("modules/chat_input/native/action_buttons/ChatInputActionButton.tsx");
            ChatButton = m && m.default;
            var im = moduleAt("design/components/Icon/native/redesign/generated/LanguageIcon.tsx");
            LanguageIcon = im && im.LanguageIcon;
        } catch (e) { /* botão de texto como fallback */ }
    }

    function TranslateButton() {
        vd.storage.useProxy(store);
        var on = isOn();
        var label = on ? "Slang Translate ligado" : "Slang Translate desligado";

        if (ChatButton) {
            var IconComponent = LanguageIcon
                ? function (props) { return h(LanguageIcon, props); }
                : function () { return h(Text, { style: { fontSize: 16 } }, "🌐"); };
            return h(ChatButton, {
                accessibilityLabel: label,
                accessibilityState: { checked: on },
                IconComponent: IconComponent,
                onPress: toggleEnabled
            });
        }
        return h(Pressable, {
            onPress: toggleEnabled,
            accessibilityRole: "button",
            accessibilityLabel: label,
            style: { justifyContent: "center", alignItems: "center", paddingHorizontal: 6 }
        }, h(Text, { style: { fontSize: 18, opacity: on ? 1 : 0.45 } }, "🌐"));
    }

    function patchChatButton() {
        resolveComponents();
        if (!setting("showButton")) return;
        var paths = [
            { path: "modules/chat_input/native/action_buttons/ChatInputRightActions.tsx", side: "right" },
            { path: "modules/chat_input/native/action_buttons/ChatInputActions.tsx", side: "left" }
        ];
        for (var i = 0; i < paths.length; i++) {
            var mod = moduleAt(paths[i].path);
            var comp = mod && mod.default;
            var holder = null, name = null;
            if (typeof comp === "function") { holder = mod; name = "default"; }
            else if (comp && typeof comp.type === "function") { holder = comp; name = "type"; }
            else if (comp && comp.type && typeof comp.type.render === "function") { holder = comp.type; name = "render"; }
            else if (comp && typeof comp.render === "function") { holder = comp; name = "render"; }
            if (!holder) continue;

            var side = paths[i].side;
            var key = "endcord-slang-translate-" + side;
            unpatches.push(patcher.after(name, holder, function (args, tree) {
                try {
                    var node = vd.utils.findInReactTree(tree, function (n) {
                        return n && n.props && Array.isArray(n.props.children);
                    });
                    if (!node) return tree;
                    var children = node.props.children;
                    for (var j = children.length - 1; j >= 0; j--) {
                        if (children[j] && children[j].key === key) children.splice(j, 1);
                    }
                    if (setting("showButton")) {
                        var el = h(TranslateButton, { key: key });
                        if (side === "right") children.push(el);
                        else children.unshift(el);
                    }
                } catch (e) {
                    log.error("falha ao adicionar botão na barra de chat", e);
                }
                return tree;
            }));
            return;
        }
        log.warn("barra de chat não encontrada; use as configurações para ligar/desligar");
    }

    // --------------------------------------------------------------- settings

    function SwitchRow(p) {
        return h(View, {
            style: { flexDirection: "row", alignItems: "center", paddingVertical: 10 }
        },
            h(View, { style: { flex: 1, paddingRight: 12 } },
                h(Text, { style: { color: "#f2f3f5", fontSize: 15, fontWeight: "600" } }, p.label),
                p.sub ? h(Text, { style: { color: "#b5bac1", fontSize: 12, marginTop: 2 } }, p.sub) : null
            ),
            h(Switch, {
                value: !!p.value,
                onValueChange: p.onChange,
                trackColor: { false: "#4e5058", true: "#5865f2" },
                thumbColor: "#ffffff"
            })
        );
    }

    function Field(p) {
        return h(View, { style: { marginTop: 12 } },
            h(Text, { style: { color: "#b5bac1", fontSize: 12, marginBottom: 6 } }, p.label),
            h(TextInput, {
                value: String(p.value || ""),
                onChangeText: p.onChange,
                placeholder: p.placeholder,
                placeholderTextColor: "#80848e",
                autoCapitalize: "none",
                autoCorrect: false,
                multiline: !!p.multiline,
                style: {
                    backgroundColor: "#1e1f22", color: "#f2f3f5", borderRadius: 10,
                    paddingHorizontal: 12, paddingVertical: 10, fontSize: 14,
                    minHeight: p.multiline ? 110 : 42, textAlignVertical: p.multiline ? "top" : "center"
                }
            })
        );
    }

    function Settings() {
        vd.storage.useProxy(store);
        var dicts = dictionaries();

        function test() {
            toast("🌐 Testando...");
            translateText("o que ta rolando mn? kk", "send").then(function (out) {
                vd.ui.alerts.showConfirmationAlert({
                    title: "Slang Translate · teste",
                    content: "Idioma detectado: " + detectLang("o que ta rolando mn? kk") +
                        "\nPT: o que ta rolando mn? kk\n\nEN: " + out +
                        "\n\nDicionário: " + dicts.ptEn.length + " PT→EN / " + dicts.enPt.length + " EN→PT",
                    confirmText: "OK",
                    cancelText: "Fechar",
                    onConfirm: function () { }
                });
            }).catch(function (e) {
                toast("🌐 Erro: " + (e && e.message ? e.message : String(e)), "CircleXIcon-primary");
            });
        }

        return h(ScrollView, {
            style: { flex: 1, backgroundColor: "#2b2d31" },
            contentContainerStyle: { padding: 16, paddingBottom: 40 },
            keyboardShouldPersistTaps: "handled"
        },
            h(Text, { style: { color: "#f2f3f5", fontSize: 20, fontWeight: "800" } }, "🌐 Slang Translate"),
            h(Text, { style: { color: "#b5bac1", fontSize: 12, marginTop: 4, lineHeight: 17 } },
                "Dicionário PT↔EN editável + tradução automática sem chave. Envio PT→EN, recebimento EN→PT. Sem preview: a mensagem vai direto."),

            h(View, { style: { backgroundColor: "#313338", borderRadius: 14, padding: 14, marginTop: 16 } },
                h(SwitchRow, { label: "Tradução ligada", sub: "Mesmo controle do botão 🌐", value: isOn(), onChange: function (v) { store.enabled = v; } }),
                h(SwitchRow, { label: "Traduzir o que eu envio", sub: "PT-BR -> EN", value: !!setting("translateSent"), onChange: function (v) { store.translateSent = v; } }),
                h(SwitchRow, { label: "Traduzir o que recebo", sub: "EN -> PT-BR, aparece abaixo do original", value: !!setting("translateReceived"), onChange: function (v) { store.translateReceived = v; } }),
                h(SwitchRow, { label: "Detectar idioma automaticamente", sub: "Não traduz PT->PT nem EN->EN", value: !!setting("autoDetect"), onChange: function (v) { store.autoDetect = v; } }),
                h(SwitchRow, { label: "Não traduzir minhas próprias mensagens", value: !!setting("skipOwn"), onChange: function (v) { store.skipOwn = v; } }),
                h(SwitchRow, { label: "Mostrar botão na barra", value: !!setting("showButton"), onChange: function (v) { store.showButton = v; } }),
                h(SwitchRow, { label: "Tradução online (Google)", sub: "Desligado = só dicionário, funciona offline", value: !!setting("onlineEnabled"), onChange: function (v) { store.onlineEnabled = v; warnedNetwork = false; } })
            ),

            h(View, { style: { backgroundColor: "#313338", borderRadius: 14, padding: 14, marginTop: 14 } },
                h(Text, { style: { color: "#f2f3f5", fontSize: 15, fontWeight: "700" } }, "Dicionário PT → EN"),
                h(Text, { style: { color: "#80848e", fontSize: 11, marginTop: 3 } }, dicts.ptEn.length + " termos. Uma por linha: origem=destino"),
                h(Field, {
                    label: "Suas gírias PT → EN",
                    value: setting("dictPTEN"),
                    multiline: true,
                    placeholder: "kk=lol\nvlw=thx\nbrabo=sick",
                    onChange: function (v) { store.dictPTEN = v; }
                })
            ),

            h(View, { style: { backgroundColor: "#313338", borderRadius: 14, padding: 14, marginTop: 14 } },
                h(Text, { style: { color: "#f2f3f5", fontSize: 15, fontWeight: "700" } }, "Dicionário EN → PT"),
                h(Text, { style: { color: "#80848e", fontSize: 11, marginTop: 3 } }, dicts.enPt.length + " termos. Uma por linha: origem=destino"),
                h(Field, {
                    label: "Suas gírias EN → PT",
                    value: setting("dictENPT"),
                    multiline: true,
                    placeholder: "lol=kk\nbrb=já volto\nnp=sem prob",
                    onChange: function (v) { store.dictENPT = v; }
                })
            ),

            h(View, { style: { backgroundColor: "#313338", borderRadius: 14, padding: 14, marginTop: 14 } },
                h(Pressable, {
                    onPress: test,
                    style: { backgroundColor: "#5865f2", borderRadius: 10, paddingVertical: 12, alignItems: "center" }
                }, h(Text, { style: { color: "#fff", fontWeight: "700" } }, "Testar tradução")),
                h(Text, { style: { color: "#80848e", fontSize: 11, marginTop: 10, lineHeight: 16 } },
                    "Seus termos têm prioridade sobre os nativos. Se o Google falhar, o plugin traduz só com o dicionário e avisa uma vez.")
            )
        );
    }

    // -------------------------------------------------------------- lifecycle

    return {
        onLoad: function () {
            initSettings();
            try { patchSend(); }
            catch (e) { log.error("não foi possível interceptar o envio", e); toast("🌐 Envio: " + e.message, "CircleXIcon-primary"); }
            try { patchRows(); }
            catch (e) { log.error("não foi possível interceptar mensagens recebidas", e); toast("🌐 Recebidas: " + e.message, "CircleXIcon-primary"); }
            try { patchChatButton(); }
            catch (e) { log.error("não foi possível adicionar o botão", e); }
        },

        onUnload: function () {
            unpatches.slice().forEach(function (u) { try { u(); } catch (e) { /* ignore */ } });
            unpatches.length = 0;
            translations.clear();
            inflight.clear();
            pendingRedraw.clear();
        },

        settings: Settings
    };
})()
