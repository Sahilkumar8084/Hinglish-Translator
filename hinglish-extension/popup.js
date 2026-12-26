const keyBox = document.getElementById("key");
const msg = document.getElementById("msg");

chrome.storage.local.get("apiKey").then((data) =>
{
    keyBox.value = data.apiKey || "";
});

async function send(action)
{
    try
    {
        await chrome.storage.local.set({ apiKey: keyBox.value.trim() });
        const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
        await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ["content.js"] });
        await chrome.tabs.sendMessage(tab.id, { action });
        msg.textContent = action === "translate" ? "Shuru ho gaya, page dekho." : "English wapas aa gayi.";
    }
    catch (error)
    {
        msg.textContent = "Is page pe nahi chalega: " + error.message;
    }
}

document.getElementById("go").onclick = () => send("translate");
document.getElementById("undo").onclick = () => send("restore");
