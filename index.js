(function () {
    "use strict";

    /*
     * Slang Translate — Endcord Mobile (Revenge / Bunny)
     *
     * Traduz o que você envia (PT-BR gíria -> EN gíria) e o que recebe (EN -> PT-BR),
     * com um botão 🌐 na barra de mensagem para ligar/desligar.
     * A tradução usa qualquer API compatível com o formato /chat/completions da OpenAI.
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
        previewBeforeSend: true,
        useGoogle: true
    };

    var unpatches = [];
    var pendingRedraw = new Set();
    var translations = new Map();
    var inflight = new Map();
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

    // ------------------------------------------------------------ translation (sem chave)

    // Gírias/abreviações PT-BR -> EN
    var PT_EN = [
        ["kkkk", "lol"], ["kkk", "lol"], ["kk", "lol"],
        ["vlw", "thx"], ["valeu", "thx"], ["obrigado", "thx"], ["obrigada", "thx"],
        ["blz", "ok"], ["beleza", "ok"],
        ["mn", "bro"], ["mano", "bro"],
        ["qro", "wanna"], ["quer", "want"],
        ["tm", "love u"], ["te amo", "love u"],
        ["flw", "see ya"], ["falou", "see ya"],
        ["nsei", "idk"], ["não sei", "idk"],
        ["dboa", "chill"], ["brabo", "sick"], ["foda", "dope"], ["bizarro", "weird"],
        ["maluco", "crazy"], ["loko", "crazy"],
        ["rolê", "hangout"], ["resenha", "hangout"], ["zoeira", "joking"], ["zoando", "joking"],
        ["td bem", "all good"], ["tudo bem", "all good"],
        ["q merda", "wtf"], ["que merda", "wtf"],
        ["nossa", "omg"], ["caralho", "damn"], ["porra", "damn"], ["merda", "shit"], ["bosta", "shit"],
        ["vc", "u"], ["você", "u"], ["seu", "ur"], ["sua", "ur"],
        ["pfv", "pls"], ["por favor", "pls"],
        ["bom dia", "gm"], ["boa noite", "gn"],
        ["tb", "too"], ["também", "too"],
        ["ngm", "nobody"], ["ninguém", "nobody"],
        ["cmo", "c'mon"], ["vamo", "let's go"], ["vamos", "let's go"],
        ["bjs", "kisses"], ["beijos", "kisses"],
        ["bagulho", "stuff"], ["fds", "weekend"], ["final de semana", "weekend"],
        ["boa", "nice"], ["boaa", "nice"], ["tá", "it is"], ["ta", "it is"]
    ];

    // Gírias/abreviações EN -> PT-BR
    var EN_PT = [
        ["lmao", "kkkk"], ["lol", "kk"], ["hahaha", "kkkk"], ["haha", "kk"], ["hehe", "kk"],
        ["brb", "já volto"], ["wtf", "q merda"], ["omg", "nossa"], ["oof", "nossa"], ["smh", "nossa"],
        ["idk", "nsei"], ["dunno", "nsei"], ["idc", "não me importo"],
        ["tbh", "falando a verdade"], ["ngl", "pelo amor"], ["irl", "na vida real"],
        ["gg", "boa"], ["np", "sem prob"],
        ["u", "vc"], ["ur", "seu"],
        ["pls", "pfv"], ["please", "pfv"], ["gonna", "vou"], ["wanna", "quer"],
        ["sus", "suspeito"], ["no cap", "sem brincadeira"], ["cap", "fake"],
        ["bro", "mano"], ["bruh", "cara"], ["dude", "cara"], ["man", "mn"],
        ["nice", "boa"], ["cool", "boa"], ["sick", "brabo"], ["dope", "foda"], ["chill", "dboa"], ["lit", "brabo"],
        ["thx", "vlw"], ["thanks", "vlw"], ["thank you", "vlw"], ["ty", "vlw"],
        ["see ya", "flw"], ["cya", "flw"], ["gn", "boa noite"], ["gm", "bom dia"],
        ["sorry", "desculpa"], ["damn", "caralho"], ["shit", "merda"],
        ["weekend", "fds"], ["hangout", "rolê"], ["joke", "zoeira"], ["kidding", "zoando"],
        ["asap", "logo"], ["afk", "ausente"], ["ikr", "né"],
        ["ily", "te amo"], ["love u", "te amo"], ["wyd", "o que ta fazendo"], ["wya", "onde vc tá"],
        ["yeah", "sim"], ["yep", "sim"], ["nope", "não"]
    ];

    function escapeRe(text) {
        return String(text).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    }

    function sortedDict(pairs) {
        return pairs.slice().sort(function (a, b) { return b[0].length - a[0].length; });
    }
    var PT_EN_SORTED = sortedDict(PT_EN);
    var EN_PT_SORTED = sortedDict(EN_PT);

    /** Troca cada gíria por um marcador; o Google não mexe nos marcadores */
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

    /** Endpoint gratuito que o próprio Endcord usa; nenhuma chave necessária */
    function googleTranslate(text, to) {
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
        return fetch("https://translate-pa.googleapis.com/v1/translate?" + query).then(function (res) {
            return res.json().catch(function () { return {}; }).then(function (data) {
                if (!res.ok || typeof data.translation !== "string" || !data.translation.trim()) {
                    throw new Error("Google Translate " + res.status);
                }
                return data.translation;
            });
        });
    }

    var warnedNetwork = false;

    /** target: "en" (PT->EN) ou "pt" (EN->PT) */
    function translate(text, target) {
        var to = target === "pt" ? "pt" : "en";
        var masked = maskSlang(text, to === "en" ? PT_EN_SORTED : EN_PT_SORTED);
        if (!setting("useGoogle")) return Promise.resolve(unmask(masked.text, masked.map));
        return googleTranslate(masked.text, to).then(function (out) {
            return unmask(out, masked.map);
        }).catch(function (e) {
            if (!warnedNetwork) {
                warnedNetwork = true;
                toast("🌐 Google falhou; usando só o dicionário", "CircleXIcon-primary");
            }
            return unmask(masked.text, masked.map);
        });
    }

    /** Traduz só texto normal; menções, emoji, links e código ficam byte a byte */
    function translatePreserving(text, target) {
        var protectedPattern = /(```[\s\S]*?```|`[^`\n]*`|https?:\/\/[^\s<>]+|<@!?\d+>|<@&\d+>|<#\d+>|<a?:[\w~]+:\d+>)/g;
        var parts = String(text).split(protectedPattern);
        return Promise.all(parts.map(function (part, index) {
            if (index % 2 === 1 || !part.trim()) return Promise.resolve(part);
            return translate(part, target).then(function (out) { return out || part; });
        })).then(function (translated) { return translated.join(""); });
    }

    // ------------------------------------------------------------------ send

    function patchSend() {
        var actions;
        try { actions = vd.metro.findByProps("sendMessage", "editMessage"); } catch (e) { actions = undefined; }
        if (!actions || typeof actions.sendMessage !== "function") throw new Error("Ações de mensagem não encontradas");

        function rewrite(data, isEdit) {
            if (!isOn() || !setting("translateSent") || !data || typeof data.content !== "string") return Promise.resolve();
            var content = data.content.trim();
            if (!content || content.length > 2000 || content.charAt(0) === "/") return Promise.resolve();
            if (/^```/.test(content)) return Promise.resolve();
            return translatePreserving(content, "en").then(function (out) {
                if (out && out !== data.content) data.content = out;
            }).catch(function (e) {
                log.error("não foi possível traduzir a mensagem enviada", e);
                toast("🌐 Falha na tradução; mensagem enviada como estava", "CircleXIcon-primary");
            });
        }

        unpatches.push(patcher.instead("sendMessage", actions, function (args, original) {
            var self = this;
            var data = args && args[1];
            var before = data && typeof data.content === "string" ? data.content : "";
            return rewrite(data, false).then(function () {
                var translated = data && typeof data.content === "string" ? data.content : before;
                if (setting("previewBeforeSend") && translated && translated !== before) {
                    try {
                        return new Promise(function (resolve) {
                            vd.ui.alerts.showConfirmationAlert({
                                title: "🌐 Conferir tradução antes de enviar",
                                content: "ORIGINAL:\n" + before + "\n\nENGLISH:\n" + translated,
                                confirmText: "Enviar tradução",
                                cancelText: "Cancelar",
                                onConfirm: function () {
                                    try { resolve(original.apply(self, args)); }
                                    catch (e) { resolve(undefined); log.error("o envio falhou após o preview", e); }
                                },
                                onCancel: function () { resolve(undefined); }
                            });
                        }); // O envio original fica bloqueado até a confirmação.
                    } catch (e) {
                        log.error("não foi possível abrir o preview; enviando a tradução", e);
                    }
                }
                return original.apply(self, args);
            });
        }));
        unpatches.push(patcher.instead("editMessage", actions, function (args, original) {
            var self = this;
            return rewrite(args[2], true).then(function () { return original.apply(self, args); });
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

            // Faz o Discord reconstruir a linha depois que a tradução chegar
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
                var job = translatePreserving(content, "pt")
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
            return; // um botão só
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
                secureTextEntry: !!p.secure,
                multiline: !!p.multiline,
                style: {
                    backgroundColor: "#1e1f22", color: "#f2f3f5", borderRadius: 10,
                    paddingHorizontal: 12, paddingVertical: 10, fontSize: 14,
                    minHeight: p.multiline ? 90 : 42, textAlignVertical: p.multiline ? "top" : "center"
                }
            })
        );
    }

    function Settings() {
        vd.storage.useProxy(store);

        function test() {
            toast("🌐 Testando a API...");
            translate("o que ta rolando mn? kk", "en")
                .then(function (out) {
                    vd.ui.alerts.showConfirmationAlert({
                        title: "Slang Translate · teste",
                        content: "PT: o que ta rolando mn? kk\n\nEN: " + out,
                        confirmText: "OK",
                        cancelText: "Fechar",
                        onConfirm: function () { }
                    });
                })
                .catch(function (e) {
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
                "PT-BR com gíria -> inglês americano informal ao enviar. Inglês -> PT-BR ao receber. O botão 🌐 liga/desliga tudo; o preview pode pedir confirmação antes do envio."),

            h(View, { style: { backgroundColor: "#313338", borderRadius: 14, padding: 14, marginTop: 16 } },
                h(SwitchRow, { label: "Tradução ligada", sub: "Mesmo controle do botão na barra de chat", value: isOn(), onChange: function (v) { store.enabled = v; } }),
                h(SwitchRow, { label: "Traduzir o que eu envio", sub: "PT-BR -> EN antes de enviar", value: !!setting("translateSent"), onChange: function (v) { store.translateSent = v; } }),
                h(SwitchRow, { label: "Traduzir o que recebo", sub: "EN -> PT-BR, aparece abaixo da mensagem original", value: !!setting("translateReceived"), onChange: function (v) { store.translateReceived = v; } }),
                h(SwitchRow, { label: "Não traduzir minhas mensagens recebidas", value: !!setting("skipOwn"), onChange: function (v) { store.skipOwn = v; } }),
                h(SwitchRow, { label: "Mostrar botão na barra", value: !!setting("showButton"), onChange: function (v) { store.showButton = v; } }),
                h(SwitchRow, { label: "Mostrar preview antes de enviar", sub: "Confirme a tradução antes de enviar a mensagem", value: !!setting("previewBeforeSend"), onChange: function (v) { store.previewBeforeSend = v; } })
            ),

            h(View, { style: { backgroundColor: "#313338", borderRadius: 14, padding: 14, marginTop: 14 } },
                h(Text, { style: { color: "#f2f3f5", fontSize: 15, fontWeight: "700" } }, "Tradução sem chave"),
                h(Text, { style: { color: "#b5bac1", fontSize: 12, marginTop: 3, lineHeight: 17 } },
                    "Dicionário local de gírias PT↔EN + Google Translate gratuito (o mesmo usado pelo Endcord). Nenhuma chave de API é necessária."),
                h(SwitchRow, {
                    label: "Usar Google Translate",
                    sub: "Desligado = só o dicionário local, funciona até offline",
                    value: !!setting("useGoogle"),
                    onChange: function (v) { store.useGoogle = v; }
                }),
                h(Text, { style: { color: "#80848e", fontSize: 11, marginTop: 8, lineHeight: 16 } },
                    "Exemplos: kk→lol, vlw→thx, brabo→sick, blz→ok, dboa→chill, mn→bro, lol→kk, brb→já volto, wtf→q merda, u→vc, np→sem prob."),
                h(Pressable, {
                    onPress: test,
                    style: { backgroundColor: "#5865f2", borderRadius: 10, paddingVertical: 12, alignItems: "center", marginTop: 16 }
                }, h(Text, { style: { color: "#fff", fontWeight: "700" } }, "Testar tradução"))
            ),

            h(Text, { style: { color: "#80848e", fontSize: 11, marginTop: 16, lineHeight: 16 } },
                "Se o Google falhar, o plugin usa só o dicionário e avisa uma vez. Mensagens já traduzidas ficam em cache até você reabrir o app.")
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
