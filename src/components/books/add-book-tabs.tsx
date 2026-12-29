"use client";

import { useState } from "react";
import { BookSearchPanel } from "@/components/books/book-search-panel";
import { ManualBookForm } from "@/components/books/manual-book-form";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

export function AddBookTabs() {
  const [tab, setTab] = useState("search");

  return (
    <Tabs value={tab} onValueChange={setTab}>
      <TabsList className="w-full sm:w-auto">
        <TabsTrigger value="search">Buscar livro</TabsTrigger>
        <TabsTrigger value="manual">Cadastro manual</TabsTrigger>
      </TabsList>

      <TabsContent value="search" className="mt-2">
        <BookSearchPanel onSwitchToManual={() => setTab("manual")} />
      </TabsContent>

      <TabsContent value="manual" className="mt-2">
        <ManualBookForm />
      </TabsContent>
    </Tabs>
  );
}
