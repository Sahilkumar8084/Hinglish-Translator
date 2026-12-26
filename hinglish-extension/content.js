if (!window.hinglishLoaded)
{
    window.hinglishLoaded = true;

    const originals = new Map();
    const SKIP = "script,style,noscript,code,pre,kbd,samp,textarea,input,select,svg,nav,[translate='no'],[contenteditable='true'],.w3-code,.w3-codespan";
    let running = false;
    let stopped = false;

    const badge = document.createElement("div");
    badge.style.cssText = "position:fixed;bottom:12px;right:12px;z-index:2147483647;background:#222;color:#fff;padding:8px 12px;border-radius:6px;font:13px sans-serif";

    function showStatus(text)
    {
        badge.textContent = text;
        document.body.appendChild(badge);
    }

    function collectNodes()
    {
        const root = document.querySelector("#main, main, article") || document.body;
        const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
        const nodes = [];
        let node;
        while ((node = walker.nextNode()))
        {
            const parent = node.parentElement;
            if (!originals.has(node) && /[A-Za-z]{2}/.test(node.nodeValue) && !parent.closest(SKIP))
            {
                nodes.push(node);
            }
        }
        return nodes;
    }

    async function translatePage()
    {
        if (running)
        {
            return;
        }
        running = true;
        stopped = false;
        const nodes = collectNodes();
        const SIZE = 40;

        for (let i = 0; i < nodes.length && !stopped; i += SIZE)
        {
            showStatus("Hinglish bana raha hoon... " + i + "/" + nodes.length);
            const batch = nodes.slice(i, i + SIZE);
            const items = batch.map((n) =>
            ({
                text: n.nodeValue.trim(),
                context: (n.parentElement.closest("p,li,td,h1,h2,h3,div") || n.parentElement).textContent.trim().slice(0, 300)
            }));
            const reply = await chrome.runtime.sendMessage({ items });

            if (reply.error)
            {
                showStatus("Error: " + reply.error);
                running = false;
                return;
            }
            if (stopped)
            {
                break;
            }
            batch.forEach((n, j) =>
            {
                const old = n.nodeValue;
                originals.set(n, old);
                n.nodeValue = old.match(/^\s*/)[0] + reply.results[j] + old.match(/\s*$/)[0];
            });
        }

        running = false;
        badge.remove();
    }

    function restorePage()
    {
        stopped = true;
        originals.forEach((text, node) =>
        {
            node.nodeValue = text;
        });
        originals.clear();
        badge.remove();
    }

    chrome.runtime.onMessage.addListener((message) =>
    {
        if (message.action === "translate")
        {
            translatePage();
        }
        else if (message.action === "restore")
        {
            restorePage();
        }
    });
}
