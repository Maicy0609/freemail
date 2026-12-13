import { useCallback, useEffect, useState, type FormEvent } from "react";
import { format } from "date-fns/format";
import toast from "react-hot-toast";
import {
  getAddressHistory,
  getEmails,
  getAdminApiKeys,
  deleteAdminApiKey,
  deleteAddressEmails,
  type AddressHistoryItem,
  type AdminApiKeyItem,
} from "../services/api";
import type { Email } from "../database_types";
import { MailDetail } from "./MailDetail";
import ArrowUturnLeft from "../components/icons/ArrowUturnLeft";
import { TrashIcon } from "../components/icons/TrashIcon";

const STORAGE_KEY = "vmail_admin_password";
const PAGE_SIZE = 50;

type Tab = "addresses" | "apikeys";

export function Admin() {
  const [password, setPassword] = useState<string>(
    () => sessionStorage.getItem(STORAGE_KEY) || "",
  );
  const [passwordInput, setPasswordInput] = useState("");
  const [tab, setTab] = useState<Tab>("addresses");

  const [items, setItems] = useState<AddressHistoryItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [offset, setOffset] = useState(0);

  const [selected, setSelected] = useState<string | null>(null);
  const [emails, setEmails] = useState<Email[]>([]);
  const [emailsLoading, setEmailsLoading] = useState(false);
  const [detail, setDetail] = useState<Email | null>(null);

  const [apiKeys, setApiKeys] = useState<AdminApiKeyItem[]>([]);
  const [apiKeysLoading, setApiKeysLoading] = useState(false);

  const load = useCallback(
    async (pwd: string, searchValue: string, nextOffset: number) => {
      setLoading(true);
      setError(null);
      try {
        const data = await getAddressHistory({
          password: pwd,
          search: searchValue || undefined,
          limit: PAGE_SIZE,
          offset: nextOffset,
        });
        setItems(data);
      } catch (e) {
        const message = e instanceof Error ? e.message : "加载失败";
        setError(message);
        if (message.toLowerCase().includes("password")) {
          sessionStorage.removeItem(STORAGE_KEY);
          setPassword("");
        }
      } finally {
        setLoading(false);
      }
    },
    [],
  );

  const loadApiKeys = useCallback(async (pwd: string) => {
    setApiKeysLoading(true);
    try {
      setApiKeys(await getAdminApiKeys(pwd));
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "加载 API Key 失败");
    } finally {
      setApiKeysLoading(false);
    }
  }, []);

  useEffect(() => {
    if (password) {
      load(password, "", 0);
    }
  }, [password, load]);

  useEffect(() => {
    if (password && tab === "apikeys") {
      loadApiKeys(password);
    }
  }, [password, tab, loadApiKeys]);

  const handleUnlock = (e: FormEvent) => {
    e.preventDefault();
    const pwd = passwordInput.trim();
    if (!pwd) return;
    sessionStorage.setItem(STORAGE_KEY, pwd);
    setOffset(0);
    setPassword(pwd);
    setPasswordInput("");
  };

  const handleSearch = (e: FormEvent) => {
    e.preventDefault();
    setOffset(0);
    if (password) load(password, search, 0);
  };

  const handlePage = (delta: number) => {
    const next = Math.max(offset + delta, 0);
    setOffset(next);
    if (password) load(password, search, next);
  };

  const openAddress = async (address: string) => {
    setSelected(address);
    setEmails([]);
    setEmailsLoading(true);
    try {
      const list = await getEmails(address, 100);
      setEmails(list);
    } catch {
      toast.error("加载邮件失败");
    } finally {
      setEmailsLoading(false);
    }
  };

  const removeAddressHistory = async (
    e: React.MouseEvent,
    address: string,
  ) => {
    e.stopPropagation();
    if (!window.confirm(`确定删除 ${address} 的全部邮件历史吗？`)) return;
    try {
      const n = await deleteAddressEmails(password, address);
      toast.success(`已删除 ${n} 封邮件`);
      if (selected === address) setSelected(null);
      await load(password, search, offset);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "删除失败");
    }
  };

  const removeApiKey = async (id: string, last6: string) => {
    if (!window.confirm(`确定删除以 ${last6} 结尾的 API Key 吗？此操作不可撤销。`))
      return;
    try {
      await deleteAdminApiKey(password, id);
      toast.success("API Key 已删除");
      setApiKeys((prev) => prev.filter((k) => k.id !== id));
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "删除失败");
    }
  };

  if (!password) {
    return (
      <main className="mx-auto flex min-h-screen w-full max-w-md flex-col justify-center px-5 pt-24 pb-16 text-white">
        <h1 className="mb-2 text-2xl font-semibold">管理后台</h1>
        <p className="mb-6 text-sm text-gray-400">
          输入管理密码，查看收信历史与管理 API。
        </p>
        <form onSubmit={handleUnlock} className="flex flex-col gap-3">
          <input
            type="password"
            value={passwordInput}
            onChange={(e) => setPasswordInput(e.target.value)}
            placeholder="管理密码"
            autoFocus
            className="w-full rounded-lg border border-gray-700 bg-gray-900 px-3 py-2 text-white placeholder-gray-500 focus:border-cyan-500 focus:outline-none"
          />
          <button
            type="submit"
            disabled={!passwordInput.trim()}
            className="rounded-lg bg-cyan-600 px-4 py-2 font-medium transition-colors hover:bg-cyan-700 disabled:cursor-not-allowed disabled:bg-gray-600"
          >
            进入
          </button>
        </form>
        {error && <p className="mt-4 text-sm text-red-400">{error}</p>}
      </main>
    );
  }

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-5xl flex-col px-5 pt-24 pb-16 text-white">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">管理后台</h1>
          <p className="text-sm text-gray-400">
            {tab === "addresses"
              ? "收到过邮件的地址，按最后收信时间排序"
              : "已创建的 API Key，可查看末 6 位并删除"}
          </p>
        </div>
        <button
          onClick={() => {
            sessionStorage.removeItem(STORAGE_KEY);
            setPassword("");
            setItems([]);
            setApiKeys([]);
          }}
          className="rounded-lg border border-gray-700 px-3 py-1.5 text-sm text-gray-300 hover:border-gray-500"
        >
          退出
        </button>
      </div>

      <div className="mb-6 flex gap-2 border-b border-gray-800">
        <button
          onClick={() => setTab("addresses")}
          className={`px-4 py-2 text-sm ${
            tab === "addresses"
              ? "border-b-2 border-cyan-400 text-cyan-300"
              : "text-gray-400 hover:text-gray-200"
          }`}
        >
          地址历史
        </button>
        <button
          onClick={() => setTab("apikeys")}
          className={`px-4 py-2 text-sm ${
            tab === "apikeys"
              ? "border-b-2 border-cyan-400 text-cyan-300"
              : "text-gray-400 hover:text-gray-200"
          }`}
        >
          API 管理
        </button>
      </div>

      {error && (
        <div className="mb-4 rounded-lg border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-sm text-amber-100">
          {error}
        </div>
      )}

      {tab === "apikeys" ? (
        <section>
          {apiKeysLoading ? (
            <p className="py-10 text-center text-sm text-gray-400">加载中…</p>
          ) : apiKeys.length === 0 ? (
            <p className="text-sm text-gray-400">还没有创建 API Key</p>
          ) : (
            <div className="overflow-x-auto rounded-lg border border-gray-800">
              <table className="w-full text-left text-sm">
                <thead className="bg-gray-900 text-gray-400">
                  <tr>
                    <th className="px-4 py-3 font-medium">名称</th>
                    <th className="px-4 py-3 font-medium">Key（末 6 位）</th>
                    <th className="px-4 py-3 font-medium">状态</th>
                    <th className="px-4 py-3 font-medium">创建时间</th>
                    <th className="px-4 py-3 font-medium">最后使用</th>
                    <th className="px-4 py-3 font-medium">操作</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-800">
                  {apiKeys.map((k) => (
                    <tr key={k.id}>
                      <td className="px-4 py-3">
                        {k.name || <span className="text-gray-500">未命名</span>}
                      </td>
                      <td className="px-4 py-3 font-mono text-xs md:text-sm">
                        ••••••{k.keyLast6}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={
                            k.isActive ? "text-green-400" : "text-gray-500"
                          }
                        >
                          {k.isActive ? "启用" : "禁用"}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-gray-400">
                        {format(new Date(k.createdAt), "yyyy-MM-dd HH:mm")}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-gray-400">
                        {k.lastUsedAt
                          ? format(new Date(k.lastUsedAt), "yyyy-MM-dd HH:mm")
                          : "从未"}
                      </td>
                      <td className="px-4 py-3">
                        <button
                          onClick={() => removeApiKey(k.id, k.keyLast6)}
                          title="删除 API Key"
                          className="rounded-md border border-red-500/40 p-1.5 text-red-400 hover:bg-red-500/10"
                        >
                          <TrashIcon className="h-4 w-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      ) : selected ? (
        <section>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <button
              onClick={() => {
                setSelected(null);
                setDetail(null);
              }}
              className="flex items-center gap-2 text-sm text-cyan-400 hover:text-cyan-300"
            >
              <ArrowUturnLeft /> 返回地址列表
            </button>
            <button
              onClick={(e) => removeAddressHistory(e, selected)}
              className="flex items-center gap-2 rounded-lg border border-red-500/40 px-3 py-1.5 text-sm text-red-400 hover:bg-red-500/10"
            >
              <TrashIcon className="h-4 w-4" /> 删除该地址的全部邮件
            </button>
          </div>
          <h2 className="mb-3 break-all text-lg font-semibold">{selected}</h2>

          {emailsLoading ? (
            <p className="py-10 text-center text-sm text-gray-400">加载中…</p>
          ) : emails.length === 0 ? (
            <p className="text-sm text-gray-400">没有邮件</p>
          ) : (
            <ul className="divide-y divide-gray-800 rounded-lg border border-gray-800">
              {emails.map((email) => (
                <li key={email.id}>
                  <button
                    onClick={() => setDetail(email)}
                    className="flex w-full flex-col gap-1 px-4 py-3 text-left hover:bg-gray-800/60"
                  >
                    <div className="flex items-center justify-between gap-4">
                      <span className="truncate font-medium">
                        {email.subject || "(无主题)"}
                      </span>
                      <span className="shrink-0 text-xs text-gray-500">
                        {format(new Date(email.createdAt), "MM-dd HH:mm")}
                      </span>
                    </div>
                    <span className="truncate text-xs text-gray-400">
                      {email.from?.address || email.messageFrom}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}

          {detail && (
            <div className="fixed inset-0 z-30 overflow-y-auto bg-[#1f2023] p-5 pt-24">
              <div className="mx-auto max-w-4xl">
                <button
                  onClick={() => setDetail(null)}
                  className="mb-4 flex items-center gap-2 text-sm text-cyan-400 hover:text-cyan-300"
                >
                  <ArrowUturnLeft /> 返回邮件列表
                </button>
                <MailDetail email={detail} onClose={() => setDetail(null)} />
              </div>
            </div>
          )}
        </section>
      ) : (
        <section>
          <form onSubmit={handleSearch} className="mb-4 flex gap-2">
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="搜索地址…"
              className="flex-1 rounded-lg border border-gray-700 bg-gray-900 px-3 py-2 text-white placeholder-gray-500 focus:border-cyan-500 focus:outline-none"
            />
            <button
              type="submit"
              className="rounded-lg bg-cyan-600 px-4 py-2 font-medium hover:bg-cyan-700"
            >
              搜索
            </button>
          </form>

          {loading ? (
            <p className="py-10 text-center text-sm text-gray-400">加载中…</p>
          ) : items.length === 0 ? (
            <p className="text-sm text-gray-400">暂无记录</p>
          ) : (
            <div className="overflow-x-auto rounded-lg border border-gray-800">
              <table className="w-full text-left text-sm">
                <thead className="bg-gray-900 text-gray-400">
                  <tr>
                    <th className="px-4 py-3 font-medium">地址</th>
                    <th className="px-4 py-3 font-medium">邮件数</th>
                    <th className="px-4 py-3 font-medium">最后收信</th>
                    <th className="px-4 py-3 font-medium">操作</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-800">
                  {items.map((item) => (
                    <tr
                      key={item.address}
                      onClick={() => openAddress(item.address)}
                      className="cursor-pointer hover:bg-gray-800/60"
                    >
                      <td className="break-all px-4 py-3 font-mono text-xs md:text-sm">
                        {item.address}
                      </td>
                      <td className="px-4 py-3">{item.count}</td>
                      <td className="whitespace-nowrap px-4 py-3 text-gray-400">
                        {format(
                          new Date(item.lastReceivedAt * 1000),
                          "yyyy-MM-dd HH:mm",
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <button
                          onClick={(e) => removeAddressHistory(e, item.address)}
                          title="删除该地址的全部邮件"
                          className="rounded-md border border-red-500/40 p-1.5 text-red-400 hover:bg-red-500/10"
                        >
                          <TrashIcon className="h-4 w-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <div className="mt-4 flex items-center justify-between text-sm">
            <button
              onClick={() => handlePage(-PAGE_SIZE)}
              disabled={offset === 0 || loading}
              className="rounded-lg border border-gray-700 px-3 py-1.5 disabled:opacity-40"
            >
              上一页
            </button>
            <span className="text-gray-500">
              第 {Math.floor(offset / PAGE_SIZE) + 1} 页
            </span>
            <button
              onClick={() => handlePage(PAGE_SIZE)}
              disabled={items.length < PAGE_SIZE || loading}
              className="rounded-lg border border-gray-700 px-3 py-1.5 disabled:opacity-40"
            >
              下一页
            </button>
          </div>
        </section>
      )}
    </main>
  );
}
