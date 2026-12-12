import { useCallback, useEffect, useState, type FormEvent } from "react";
import { format } from "date-fns/format";
import toast from "react-hot-toast";
import {
  getAddressHistory,
  getEmails,
  type AddressHistoryItem,
} from "../services/api";
import type { Email } from "../database_types";
import { MailDetail } from "./MailDetail";
import ArrowUturnLeft from "../components/icons/ArrowUturnLeft";

const STORAGE_KEY = "vmail_admin_password";
const PAGE_SIZE = 50;

export function Admin() {
  const [password, setPassword] = useState<string>(
    () => sessionStorage.getItem(STORAGE_KEY) || "",
  );
  const [passwordInput, setPasswordInput] = useState("");
  const [items, setItems] = useState<AddressHistoryItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [offset, setOffset] = useState(0);
  const [selected, setSelected] = useState<string | null>(null);
  const [emails, setEmails] = useState<Email[]>([]);
  const [emailsLoading, setEmailsLoading] = useState(false);
  const [detail, setDetail] = useState<Email | null>(null);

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

  useEffect(() => {
    if (password) {
      load(password, "", 0);
    }
  }, [password, load]);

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

  if (!password) {
    return (
      <main className="mx-auto flex min-h-screen w-full max-w-md flex-col justify-center px-5 pt-24 pb-16 text-white">
        <h1 className="mb-2 text-2xl font-semibold">管理后台</h1>
        <p className="mb-6 text-sm text-gray-400">
          输入管理密码，查看收到过邮件的地址历史。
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
          <h1 className="text-2xl font-semibold">地址历史</h1>
          <p className="text-sm text-gray-400">
            收到过邮件的地址，按最后收信时间排序
          </p>
        </div>
        <button
          onClick={() => {
            sessionStorage.removeItem(STORAGE_KEY);
            setPassword("");
            setItems([]);
          }}
          className="rounded-lg border border-gray-700 px-3 py-1.5 text-sm text-gray-300 hover:border-gray-500"
        >
          退出
        </button>
      </div>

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

      {error && (
        <div className="mb-4 rounded-lg border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-sm text-amber-100">
          {error}
        </div>
      )}

      {selected ? (
        <section>
          <button
            onClick={() => {
              setSelected(null);
              setDetail(null);
            }}
            className="mb-4 flex items-center gap-2 text-sm text-cyan-400 hover:text-cyan-300"
          >
            <ArrowUturnLeft /> 返回地址列表
          </button>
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
