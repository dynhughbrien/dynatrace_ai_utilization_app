import React from "react";
import { Link } from "react-router-dom";
import { AppHeader } from "@dynatrace/strato-components-preview/layouts";

export const Header = () => {
  return (
    <AppHeader>
      <AppHeader.Navigation>
        <AppHeader.Logo as={Link} to="/" />
        <AppHeader.NavigationItem as={Link} to="/explore">
          Explore signals
        </AppHeader.NavigationItem>
        <AppHeader.NavigationItem as={Link} to="/">
          Overview
        </AppHeader.NavigationItem>
        <AppHeader.NavigationItem as={Link} to="/traces">
          Traces
        </AppHeader.NavigationItem>
        <AppHeader.NavigationItem as={Link} to="/logs">
          Logs
        </AppHeader.NavigationItem>
        <AppHeader.NavigationItem as={Link} to="/metrics">
          Metrics
        </AppHeader.NavigationItem>
        <AppHeader.NavigationItem as={Link} to="/cost">
          Cost
        </AppHeader.NavigationItem>
      </AppHeader.Navigation>
    </AppHeader>
  );
};
